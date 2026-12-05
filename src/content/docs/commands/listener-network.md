---
title: Listener và network
description: Lệnh quản lý listener, cấu hình tnsnames và service, Easy Connect, kiểm tra và xử lý lỗi kết nối Oracle Net trên 19c.
sidebar:
  order: 9
---

File cấu hình nằm ở `$ORACLE_HOME/network/admin` (hoặc thư mục do `TNS_ADMIN` chỉ định). Trên Grid Infrastructure, listener chạy từ Grid home.

## lsnrctl

```bash
lsnrctl status                 # listener mặc định tên LISTENER
lsnrctl status LISTENER_PDB    # listener khác tên
lsnrctl services               # service, handler, số kết nối đã nhận/từ chối
lsnrctl start | stop | reload
lsnrctl show log_status
lsnrctl set log_status off     # tạm tắt log khi file quá lớn
```

Trong `lsnrctl status`: `status READY` = instance tự đăng ký (dynamic registration); `status UNKNOWN` = khai báo tĩnh trong `SID_LIST`.

## listener.ora

```text title="$ORACLE_HOME/network/admin/listener.ora"
LISTENER =
  (DESCRIPTION_LIST =
    (DESCRIPTION =
      (ADDRESS = (PROTOCOL = TCP)(HOST = dbhost.example.com)(PORT = 1521))
      (ADDRESS = (PROTOCOL = IPC)(KEY = EXTPROC1521))
    )
  )

# Đăng ký tĩnh: cần cho RMAN duplicate, Data Guard broker, kết nối khi instance tắt
SID_LIST_LISTENER =
  (SID_LIST =
    (SID_DESC =
      (GLOBAL_DBNAME = ORCL_DGMGRL)
      (ORACLE_HOME = /u01/app/oracle/product/19.0.0/dbhome_1)
      (SID_NAME = ORCL)
    )
  )

# Bảo mật
ADMIN_RESTRICTIONS_LISTENER = ON
VALID_NODE_CHECKING_REGISTRATION_LISTENER = ON
```

## Dynamic registration (LREG)

Từ 12c, background process **LREG** (thay PMON) đăng ký service với listener khoảng mỗi 60 giây.

```sql
SHOW PARAMETER local_listener
SHOW PARAMETER service_names
ALTER SYSTEM SET local_listener = '(ADDRESS=(PROTOCOL=TCP)(HOST=dbhost.example.com)(PORT=1522))' SCOPE = BOTH;
ALTER SYSTEM REGISTER;            -- đăng ký ngay, không chờ
```

Listener ở cổng khác 1521 bắt buộc phải đặt `local_listener` thì instance mới đăng ký được.

## Service

Không nên dùng `service_names` cho ứng dụng; tạo service riêng để dễ chuyển tải, tắt bật độc lập.

```sql
-- Single instance không có Grid
EXEC DBMS_SERVICE.CREATE_SERVICE(service_name => 'app_svc', network_name => 'app_svc');
EXEC DBMS_SERVICE.START_SERVICE('app_svc');
EXEC DBMS_SERVICE.STOP_SERVICE('app_svc');
SELECT name, network_name, pdb FROM cdb_services;
SELECT service_name, COUNT(*) FROM v$session GROUP BY service_name;
```

```bash
# Có Grid Infrastructure (RAC/Oracle Restart): dùng srvctl
srvctl add service -db ORCL -service app_svc -pdb pdb1 -preferred ORCL1 -available ORCL2 -role PRIMARY
srvctl start service -db ORCL -service app_svc
srvctl status service -db ORCL
srvctl relocate service -db ORCL -service app_svc -oldinst ORCL1 -newinst ORCL2
```

Service với `-role PRIMARY` chỉ chạy khi DB là primary: kỹ thuật chuẩn để ứng dụng tự theo primary sau switchover Data Guard.

## Phía client: tnsnames.ora, sqlnet.ora

```text title="tnsnames.ora"
APP =
  (DESCRIPTION =
    (CONNECT_TIMEOUT = 5)(RETRY_COUNT = 3)(TRANSPORT_CONNECT_TIMEOUT = 3)
    (ADDRESS_LIST =
      (LOAD_BALANCE = OFF)(FAILOVER = ON)
      (ADDRESS = (PROTOCOL = TCP)(HOST = prim-scan.example.com)(PORT = 1521))
      (ADDRESS = (PROTOCOL = TCP)(HOST = stby-scan.example.com)(PORT = 1521))
    )
    (CONNECT_DATA = (SERVER = DEDICATED)(SERVICE_NAME = app_svc))
  )
```

```text title="sqlnet.ora"
NAMES.DIRECTORY_PATH = (TNSNAMES, EZCONNECT)
SQLNET.EXPIRE_TIME = 10                  # dead connection detection (phút)
SQLNET.INBOUND_CONNECT_TIMEOUT = 60
SQLNET.ALLOWED_LOGON_VERSION_SERVER = 12
TCP.VALIDNODE_CHECKING = YES
TCP.INVITED_NODES = (10.0.0.0/24, apphost1)
```

### Easy Connect

```bash
sqlplus app_user@//dbhost.example.com:1521/app_svc
sqlplus app_user@dbhost:1521/pdb1
# 19c Easy Connect Plus: nhiều host, tham số
sqlplus app_user@"tcp://host1,host2:1521/app_svc?connect_timeout=5&retry_count=3"
```

## Kiểm tra kết nối

```bash
tnsping APP                          # chỉ kiểm tra listener, không kiểm tra DB/đăng nhập
sqlplus -L app_user@APP              # -L: không hỏi lại khi sai
nc -zv dbhost.example.com 1521       # cổng có mở không (firewall)
```

```sql
-- Thông tin kết nối của session hiện tại
SELECT SYS_CONTEXT('USERENV', 'SERVICE_NAME') svc,
       SYS_CONTEXT('USERENV', 'IP_ADDRESS')  ip,
       SYS_CONTEXT('USERENV', 'NETWORK_PROTOCOL') proto
FROM   dual;
```

## Lỗi kết nối thường gặp

| Lỗi | Nguyên nhân thường gặp | Kiểm tra |
| --- | --- | --- |
| `ORA-12541: TNS:no listener` | Listener chưa chạy, sai host/port, firewall | `lsnrctl status`, `nc -zv` |
| `ORA-12514: listener does not currently know of service` | Service chưa đăng ký, sai tên, DB chưa mở/PDB đóng | `lsnrctl services`, `ALTER SYSTEM REGISTER` |
| `ORA-12505: listener does not currently know of SID` | Dùng SID thay vì SERVICE_NAME | Đổi sang `SERVICE_NAME` |
| `ORA-12154: could not resolve the connect identifier` | Alias không có trong tnsnames, sai `TNS_ADMIN` | `echo $TNS_ADMIN`, `tnsping` |
| `ORA-12170 / ORA-12535: Connect timeout` | Firewall chặn, mạng | `traceroute`, firewall |
| `ORA-12519/12520: no appropriate service handler` | Hết `processes` | `V$RESOURCE_LIMIT` |
| `ORA-01017: invalid username/password` | Sai mật khẩu, phân biệt hoa thường | `DBA_USERS`, audit |
| `ORA-28040: No matching authentication protocol` | Client cũ hơn `ALLOWED_LOGON_VERSION_SERVER` | Hạ tham số hoặc nâng client |

Log listener (định dạng XML và text): `$ORACLE_BASE/diag/tnslsnr/<host>/listener/alert/log.xml` và `.../trace/listener.log`.

## Shared server

```sql
ALTER SYSTEM SET shared_servers = 5;
ALTER SYSTEM SET dispatchers = '(PROTOCOL=TCP)(DISPATCHERS=2)';
SELECT name, status, requests, busy FROM v$shared_server;
SELECT name, status, messages FROM v$dispatcher;
```

Client ép dùng dedicated: `(SERVER = DEDICATED)`. Các thao tác DBA (startup/shutdown, RMAN) nên dùng dedicated server.

## Database link

```sql
CREATE DATABASE LINK src_link CONNECT TO app_ro IDENTIFIED BY "Pass#1" USING 'srchost:1521/app_svc';
SELECT * FROM dual@src_link;
SELECT owner, db_link, username, host FROM dba_db_links;
DROP DATABASE LINK src_link;
```

## Liên kết

- Bài học: [Oracle Net Services](/lessons/oca/04-oracle-net/)
- [Net Services Administrator's Guide 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/netag/)
