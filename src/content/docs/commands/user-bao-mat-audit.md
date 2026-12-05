---
title: User, bảo mật và audit
description: Lệnh tạo và quản lý user, privilege, role, profile, mật khẩu và unified auditing trên Oracle 19c.
sidebar:
  order: 3
---

## Tạo và sửa user

```sql
CREATE USER app_owner IDENTIFIED BY "Str0ng#Pass"
  DEFAULT TABLESPACE users
  TEMPORARY TABLESPACE temp
  QUOTA 10G ON users
  PROFILE app_profile
  PASSWORD EXPIRE;

ALTER USER app_owner IDENTIFIED BY "N3w#Pass";
ALTER USER app_owner ACCOUNT LOCK;
ALTER USER app_owner ACCOUNT UNLOCK;
ALTER USER app_owner QUOTA UNLIMITED ON users;
ALTER USER app_owner DEFAULT ROLE ALL EXCEPT dba_like_role;
DROP USER app_owner CASCADE;            -- xóa cả object của user
```

User chỉ chứa object, không cho đăng nhập (schema-only account, có từ 18c):

```sql
CREATE USER app_schema NO AUTHENTICATION;
ALTER USER app_schema IDENTIFIED BY "Temp#Pass";   -- khi cần đăng nhập tạm
ALTER USER app_schema NO AUTHENTICATION;
```

Trong CDB: user chung (common user) tạo ở root, tên phải có tiền tố `C##` (mặc định, theo `common_user_prefix`); user cục bộ (local user) tạo trong PDB.

```sql
-- Ở CDB$ROOT
CREATE USER c##dba_ops IDENTIFIED BY "Str0ng#Pass" CONTAINER = ALL;
GRANT CREATE SESSION, SET CONTAINER TO c##dba_ops CONTAINER = ALL;
```

## Xem user

```sql
SELECT username, account_status, lock_date, expiry_date, default_tablespace,
       profile, authentication_type, last_login, oracle_maintained, common
FROM   dba_users
ORDER  BY created DESC;

SELECT tablespace_name, ROUND(bytes / 1048576) AS used_mb,
       DECODE(max_bytes, -1, 'UNLIMITED', ROUND(max_bytes / 1048576)) AS quota_mb
FROM   dba_ts_quotas WHERE username = 'APP_OWNER';
```

Cột cần chú ý: `ACCOUNT_STATUS` (`OPEN`, `LOCKED(TIMED)`, `EXPIRED(GRACE)`...), `LAST_LOGIN` (từ 12c), `ORACLE_MAINTAINED = 'Y'` là user do Oracle tạo.

## Privilege và role

```sql
-- System privilege
GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE PROCEDURE TO app_owner;
GRANT CREATE SESSION TO report_user WITH ADMIN OPTION;     -- được cấp lại system priv

-- Object privilege
GRANT SELECT, INSERT, UPDATE ON app_owner.orders TO app_user;
GRANT SELECT ON app_owner.orders TO report_user WITH GRANT OPTION;
GRANT READ ON app_owner.orders TO report_user;   -- 12c+: chỉ đọc, không SELECT ... FOR UPDATE

REVOKE INSERT ON app_owner.orders FROM app_user;

-- Role
CREATE ROLE app_read;
GRANT SELECT ON app_owner.orders TO app_read;
GRANT app_read TO report_user;
CREATE ROLE app_admin IDENTIFIED BY "R0le#Pass";   -- role có mật khẩu, phải SET ROLE
SET ROLE app_admin IDENTIFIED BY "R0le#Pass";
```

Lưu ý thi và vận hành: thu hồi system privilege cấp `WITH ADMIN OPTION` **không** lan truyền (người được cấp lại vẫn giữ quyền); thu hồi object privilege cấp `WITH GRANT OPTION` **có** lan truyền.

### Kiểm tra ai có quyền gì

```sql
SELECT grantee, privilege, admin_option FROM dba_sys_privs  WHERE grantee = 'APP_OWNER';
SELECT grantee, owner, table_name, privilege, grantable FROM dba_tab_privs WHERE grantee = 'APP_USER';
SELECT grantee, granted_role, admin_option, default_role FROM dba_role_privs WHERE grantee = 'REPORT_USER';

-- Quyền của session hiện tại
SELECT * FROM session_privs;
SELECT * FROM session_roles;

-- Ai có quyền nguy hiểm
SELECT grantee, privilege FROM dba_sys_privs
WHERE  privilege IN ('ALTER SYSTEM', 'DROP ANY TABLE', 'SELECT ANY TABLE', 'GRANT ANY PRIVILEGE')
AND    grantee NOT IN (SELECT username FROM dba_users WHERE oracle_maintained = 'Y');
```

### Privilege Analysis (19c: miễn phí trong EE)

Tìm quyền thực sự được dùng để áp dụng least privilege:

```sql
BEGIN
  DBMS_PRIVILEGE_CAPTURE.CREATE_CAPTURE(
    name => 'CAP_APP', type => DBMS_PRIVILEGE_CAPTURE.G_CONTEXT,
    condition => 'SYS_CONTEXT(''USERENV'',''SESSION_USER'') = ''APP_USER''');
  DBMS_PRIVILEGE_CAPTURE.ENABLE_CAPTURE('CAP_APP');
END;
/
-- ... chạy ứng dụng một thời gian ...
EXEC DBMS_PRIVILEGE_CAPTURE.DISABLE_CAPTURE('CAP_APP');
EXEC DBMS_PRIVILEGE_CAPTURE.GENERATE_RESULT('CAP_APP');
SELECT * FROM dba_used_privs   WHERE capture = 'CAP_APP';
SELECT * FROM dba_unused_privs WHERE capture = 'CAP_APP';
```

## Profile và mật khẩu

```sql
CREATE PROFILE app_profile LIMIT
  FAILED_LOGIN_ATTEMPTS 5
  PASSWORD_LOCK_TIME    1/24        -- 1 giờ
  PASSWORD_LIFE_TIME    90
  PASSWORD_GRACE_TIME   7
  PASSWORD_REUSE_TIME   365
  PASSWORD_REUSE_MAX    10
  PASSWORD_VERIFY_FUNCTION ora12c_verify_function
  SESSIONS_PER_USER     50
  IDLE_TIME             60;         -- phút

ALTER USER app_user PROFILE app_profile;
SELECT profile, resource_name, limit FROM dba_profiles WHERE profile = 'APP_PROFILE';
```

- Giới hạn tài nguyên (`SESSIONS_PER_USER`, `IDLE_TIME`, `CPU_PER_CALL`...) chỉ có hiệu lực khi `RESOURCE_LIMIT = TRUE` (mặc định `TRUE` từ 12c). Giới hạn mật khẩu luôn có hiệu lực.
- Hàm kiểm tra mật khẩu được tạo bởi `@?/rdbms/admin/utlpwdmg.sql` (`ora12c_verify_function`, `ora12c_strong_verify_function`).
- 19c: `INACTIVE_ACCOUNT_TIME` khóa tài khoản không đăng nhập sau N ngày (có từ 12.2).

## Unified auditing (19c)

Unified auditing ghi mọi audit record vào một nơi (`UNIFIED_AUDIT_TRAIL`). 19c mặc định ở **mixed mode** (vẫn hỗ trợ audit truyền thống). Pure unified auditing cần relink binary.

```sql
SELECT value FROM v$option WHERE parameter = 'Unified Auditing';   -- TRUE = pure mode
```

```bash
# Bật pure unified auditing (tắt DB và listener trước)
cd $ORACLE_HOME/rdbms/lib
make -f ins_rdbms.mk uniaud_on ioracle
```

### Tạo và bật audit policy

```sql
-- Audit hành động
CREATE AUDIT POLICY pol_ddl_app
  ACTIONS CREATE TABLE, DROP TABLE, ALTER TABLE;

-- Audit truy cập dữ liệu nhạy cảm
CREATE AUDIT POLICY pol_salary
  ACTIONS SELECT, UPDATE ON hr.employees;

-- Audit privilege, có điều kiện
CREATE AUDIT POLICY pol_any_priv
  PRIVILEGES SELECT ANY TABLE, DROP ANY TABLE
  WHEN 'SYS_CONTEXT(''USERENV'',''SESSION_USER'') <> ''BATCH''' EVALUATE PER SESSION;

AUDIT POLICY pol_ddl_app;
AUDIT POLICY pol_salary BY hr_app, report_user;
AUDIT POLICY pol_any_priv EXCEPT sys;
AUDIT POLICY ora_logon_failures WHENEVER NOT SUCCESSFUL;
NOAUDIT POLICY pol_salary;

SELECT policy_name, enabled_option, entity_name, success, failure FROM audit_unified_enabled_policies;
SELECT policy_name, audit_option, object_schema, object_name FROM audit_unified_policies WHERE policy_name = 'POL_SALARY';
```

Policy có sẵn đáng biết: `ORA_SECURECONFIG` (bật mặc định), `ORA_LOGON_FAILURES`, `ORA_ACCOUNT_MGMT`, `ORA_DATABASE_PARAMETER`.

### Đọc audit trail

```sql
SELECT event_timestamp, dbusername, os_username, userhost, action_name,
       object_schema, object_name, return_code, unified_audit_policies
FROM   unified_audit_trail
WHERE  event_timestamp > SYSTIMESTAMP - INTERVAL '1' DAY
ORDER  BY event_timestamp DESC;
```

Cột cần chú ý: `RETURN_CODE` khác 0 là thao tác thất bại (ví dụ 1017 = sai mật khẩu, 1031 = thiếu quyền).

### Dọn audit trail

```sql
-- Ghi các record đang nằm trong SGA queue xuống bảng (khi dùng queued-write)
EXEC DBMS_AUDIT_MGMT.FLUSH_UNIFIED_AUDIT_TRAIL;

-- Đặt mốc và xóa record cũ hơn 90 ngày
BEGIN
  DBMS_AUDIT_MGMT.SET_LAST_ARCHIVE_TIMESTAMP(
    audit_trail_type  => DBMS_AUDIT_MGMT.AUDIT_TRAIL_UNIFIED,
    last_archive_time => SYSTIMESTAMP - INTERVAL '90' DAY);
  DBMS_AUDIT_MGMT.CLEAN_AUDIT_TRAIL(
    audit_trail_type        => DBMS_AUDIT_MGMT.AUDIT_TRAIL_UNIFIED,
    use_last_arch_timestamp => TRUE);
END;
/
```

Role liên quan: `AUDIT_ADMIN` (tạo policy, dọn trail), `AUDIT_VIEWER` (chỉ đọc).

## Bảo mật khác thường dùng

```sql
-- Tìm user còn mật khẩu mặc định
SELECT * FROM dba_users_with_defpwd;

-- Mã hóa tablespace với TDE (cần keystore đã mở)
ADMINISTER KEY MANAGEMENT SET KEYSTORE OPEN IDENTIFIED BY "Wallet#Pass";
CREATE TABLESPACE secure_data DATAFILE SIZE 1G ENCRYPTION USING 'AES256' ENCRYPT;
SELECT * FROM v$encryption_wallet;
```

## Khác biệt 12c → 19c

- 18c: schema-only account (`NO AUTHENTICATION`).
- 19c: Privilege Analysis được đưa vào EE không cần Database Vault license.
- 19c: policy `ORA_LOGON_FAILURES` được bật sẵn trên database mới tạo (cần kiểm tra lại trên DB nâng cấp từ 12c).
- Audit truyền thống (`AUDIT_TRAIL`) bị deprecated từ 21c; trên 19c nên chuyển sang unified auditing.

## Liên kết

- Bài học: [User và bảo mật](/lessons/oca/05-user-bao-mat/), [Audit](/lessons/oca/10-audit/)
- [Security Guide 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/dbseg/)
