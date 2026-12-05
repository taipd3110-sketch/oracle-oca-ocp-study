---
title: "Ngày 25 · Cài đặt, patch, nâng cấp và Oracle Restart"
description: Cài Oracle Database 19c theo kiểu image-based, silent và gold image; tạo database bằng DBCA silent; vá bằng OPatch/datapatch; nâng cấp bằng AutoUpgrade; quản lý thành phần bằng Oracle Restart.
sidebar:
  order: 10
---

## Mục tiêu

Sau bài này bạn:

- Mô tả quy trình cài đặt Oracle Database 19c: chuẩn bị OS, nhóm OS, OFA, image-based install, root scripts.
- Cài silent bằng response file, tạo và dùng gold image, vá trước khi cài (`-applyRU`).
- Tạo CDB bằng DBCA ở chế độ silent.
- Áp Release Update bằng OPatch + datapatch, hiểu out-of-place patching.
- Nâng cấp lên 19c bằng AutoUpgrade (và biết các phương pháp khác), quản lý thành phần bằng Oracle Restart.

## Khái niệm chính

### Chuẩn bị hệ điều hành

- Trên Oracle Linux, gói **`oracle-database-preinstall-19c`** tạo user `oracle`, các nhóm, đặt kernel parameter và resource limit.
- Kiểm tra trước: RAM, swap, `/tmp`, dung lượng Oracle home (khoảng 7-8 GB sau khi giải nén — cần kiểm tra theo Installation Guide của nền tảng).

Nhóm OS và quyền quản trị tương ứng:

| Nhóm OS (ví dụ) | Quyền quản trị | Dùng cho |
|---|---|---|
| `oinstall` | Oracle Inventory group | Sở hữu inventory, cài phần mềm |
| `dba` | SYSDBA | Toàn quyền quản trị |
| `oper` | SYSOPER | Startup/shutdown, backup cơ bản, không xem dữ liệu |
| `backupdba` | SYSBACKUP | Backup và recovery |
| `dgdba` | SYSDG | Data Guard |
| `kmdba` | SYSKM | Quản lý keystore (TDE) |
| `racdba` | SYSRAC | Quản trị RAC |
| `asmadmin`, `asmdba`, `asmoper` | SYSASM, quyền truy cập ASM, ASM operator | Grid Infrastructure / ASM |

**OFA (Optimal Flexible Architecture)**: quy ước thư mục, ví dụ `ORACLE_BASE=/u01/app/oracle`, `ORACLE_HOME=/u01/app/oracle/product/19.0.0/dbhome_1`, inventory `/u01/app/oraInventory`, datafile `/u02/oradata/<DB_UNIQUE_NAME>`.

### Cài đặt image-based (18c+)

Phần mềm 19c phát hành dạng **image** (file zip của cả Oracle home). Giải nén trực tiếp vào thư mục `ORACLE_HOME` rồi chạy `runInstaller` từ đó — không còn thư mục "stage" riêng.

```bash title="Cài tương tác"
mkdir -p /u01/app/oracle/product/19.0.0/dbhome_1
cd /u01/app/oracle/product/19.0.0/dbhome_1
unzip -q /stage/LINUX.X64_193000_db_home.zip
./runInstaller
```

Sau khi cài, chạy **root scripts** với user root:

| Script | Khi nào | Làm gì |
|---|---|---|
| `/u01/app/oraInventory/orainstRoot.sh` | Lần cài Oracle đầu tiên trên máy | Tạo `/etc/oraInst.loc`, đặt quyền cho inventory |
| `$ORACLE_HOME/root.sh` | Mỗi Oracle home | Tạo/cập nhật `/etc/oratab`, copy `dbhome`, `oraenv`, `coraenv` vào `/usr/local/bin` |

Từ 19c, installer có thể tự chạy root scripts nếu cung cấp mật khẩu root hoặc cấu hình `sudo` (response file: `oracle.install.db.rootconfig.executeRootScript=true`, `oracle.install.db.rootconfig.configMethod=ROOT` hoặc `SUDO`).

### Cài silent bằng response file

```bash title="Cài phần mềm (software only) silent"
cp $ORACLE_HOME/install/response/db_install.rsp /stage/db_install.rsp
# Các khóa chính trong response file:
#   oracle.install.option=INSTALL_DB_SWONLY
#   UNIX_GROUP_NAME=oinstall
#   INVENTORY_LOCATION=/u01/app/oraInventory
#   ORACLE_BASE=/u01/app/oracle
#   oracle.install.db.InstallEdition=EE
#   oracle.install.db.OSDBA_GROUP=dba
#   oracle.install.db.OSOPER_GROUP=oper
#   oracle.install.db.OSBACKUPDBA_GROUP=backupdba
#   oracle.install.db.OSDGDBA_GROUP=dgdba
#   oracle.install.db.OSKMDBA_GROUP=kmdba
#   oracle.install.db.OSRACDBA_GROUP=racdba
cd $ORACLE_HOME
./runInstaller -silent -responseFile /stage/db_install.rsp -waitForCompletion
# root chạy orainstRoot.sh (nếu lần đầu) và root.sh
```

Cũng có thể truyền khóa trực tiếp trên dòng lệnh thay cho file (`./runInstaller -silent oracle.install.option=INSTALL_DB_SWONLY ...`). Cài tương tác xong có thể lưu response file từ màn hình Summary để tái sử dụng.

### Vá trước khi cài và gold image

```bash title="Áp RU vào image trước khi cài"
./runInstaller -applyRU /stage/patches/<RU_patch_dir> -silent -responseFile /stage/db_install.rsp
# hoặc -applyOneOffs /stage/p1,/stage/p2
```

**Gold image** là ảnh Oracle home đã cấu hình và vá sẵn, dùng làm chuẩn để triển khai nhiều máy:

```bash title="Tạo gold image từ home đã vá"
$ORACLE_HOME/runInstaller -createGoldImage -destinationLocation /stage/gold -silent
# Tạo ra file zip trong /stage/gold; dùng nó thay cho image gốc khi cài máy khác
```

Gold image là nền tảng của **out-of-place patching**: dựng home mới đã vá từ gold image, chuyển database sang home mới, giữ home cũ để quay lui.

### Read-only Oracle home (18c+)

`roohctl -enable` chuyển home thành read-only: file cấu hình và log (`dbs`, `network/admin`, …) được đặt dưới `ORACLE_BASE` (`ORACLE_BASE_HOME`, `ORACLE_BASE_CONFIG`; xem bằng `orabasehome`, `orabaseconfig`). Lợi ích: một home dùng chung, dễ patch out-of-place.

### Tạo database bằng DBCA silent

```bash title="CDB với 1 PDB"
dbca -silent -createDatabase \
  -templateName General_Purpose.dbc \
  -gdbName cdb1 -sid cdb1 \
  -createAsContainerDatabase true -numberOfPDBs 1 -pdbName pdb1 -pdbAdminPassword "Oracle_19c" \
  -sysPassword "Oracle_19c" -systemPassword "Oracle_19c" \
  -storageType FS -datafileDestination /u02/oradata \
  -enableArchive true -recoveryAreaDestination /u03/fra -recoveryAreaSize 20480 \
  -characterSet AL32UTF8 -memoryMgmtType auto_sga -totalMemory 4096 \
  -emConfiguration NONE
```

Hoặc `dbca -silent -createDatabase -responseFile /stage/dbca.rsp`. Các thao tác silent khác: `-deleteDatabase`, `-createPluggableDatabase`, `-deletePluggableDatabase`, `-configureDatabase`, `-createTemplateFromDB`. 19c bổ sung `-createDuplicateDB` (tạo bản sao/standby), tạo PDB bằng clone từ xa (`-createFromRemotePDB`) và relocate PDB (`-relocatePDB`). Listener: `netca -silent -responseFile netca.rsp`.

### Patching

| Thuật ngữ | Ý nghĩa |
|---|---|
| **Release Update (RU)** | Gói vá tích lũy theo quý (tháng 1, 4, 7, 10): sửa lỗi + bảo mật + một số tính năng; ví dụ 19.21 |
| **Release Update Revision (RUR)** | Chỉ vá bảo mật/lỗi nghiêm trọng trên một RU cũ; Oracle đã ngừng phát hành RUR cho 19c ở các quý gần đây (cần kiểm tra) |
| **One-off patch** | Vá lẻ cho một bug |
| **OPatch** | Công cụ áp/rollback patch vào Oracle home (`$ORACLE_HOME/OPatch`), cập nhật bằng patch 6880880 |
| **datapatch** | Áp phần thay đổi SQL/PLSQL của patch vào dictionary của mọi container |
| **OPatchAuto** | Tự động vá Grid Infrastructure + DB home (RAC, Oracle Restart) |

```bash title="In-place patching một single instance"
$ORACLE_HOME/OPatch/opatch version
cd /stage/patches/<RU>
$ORACLE_HOME/OPatch/opatch prereq CheckConflictAgainstOHWithDetail -ph ./
# Dừng mọi tiến trình dùng home: database, listener
$ORACLE_HOME/OPatch/opatch apply
# Khởi động CDB, mở mọi PDB
sqlplus / as sysdba <<'EOF'
STARTUP
ALTER PLUGGABLE DATABASE ALL OPEN;
EOF
$ORACLE_HOME/OPatch/datapatch -verbose
$ORACLE_HOME/OPatch/opatch lsinventory
```

```sql title="Kiểm tra patch SQL đã áp"
SELECT patch_id, action, status, description, action_time FROM dba_registry_sqlpatch ORDER BY action_time;
```

- `datapatch` áp vào root, seed và mọi PDB đang mở; PDB đóng lúc đó sẽ báo lỗi khi mở cho tới khi chạy lại datapatch (xem `PDB_PLUG_IN_VIOLATIONS`).
- **Out-of-place** (khuyến nghị): cài home mới (gold image hoặc `-applyRU`) → dừng DB ở home cũ → khởi động ở home mới (cập nhật `/etc/oratab`, Oracle Restart) → `datapatch`. Downtime ngắn, rollback bằng cách quay về home cũ (và `datapatch` rollback).
- RAC: vá **rolling** từng node để không downtime toàn cụm (với patch hỗ trợ rolling).

### Nâng cấp lên 19c

Đường nâng cấp **trực tiếp** lên 19c từ: **11.2.0.4, 12.1.0.2, 12.2.0.1, 18c**. Bản cũ hơn phải nâng cấp trung gian trước.

| Phương pháp | Đặc điểm |
|---|---|
| **AutoUpgrade** (`autoupgrade.jar`) | Oracle khuyến nghị cho 19c; tự động phân tích, fixup, nâng cấp, hậu nâng cấp; nhiều DB cùng lúc; có thể chuyển non-CDB thành PDB |
| DBUA | Giao diện đồ họa (vẫn có trong 19c) |
| Thủ công | `preupgrade.jar` → `STARTUP UPGRADE` ở home mới → `dbupgrade` (wrapper của `catctl.pl`) → `utlrp.sql`, `postupgrade_fixups.sql` |
| Data Pump / Full Transportable Export-Import / TTS | Migration sang database 19c mới tạo; đổi nền tảng, đổi character set, gộp tổ chức lại |
| Unplug/plug PDB | Plug PDB từ CDB cũ vào CDB 19c, `OPEN UPGRADE`, `dbupgrade -c <pdb>` |

#### AutoUpgrade

```text title="upg.cfg"
global.autoupg_log_dir=/u01/app/oracle/autoupgrade
upg1.source_home=/u01/app/oracle/product/12.2.0/dbhome_1
upg1.target_home=/u01/app/oracle/product/19.0.0/dbhome_1
upg1.sid=orcl
upg1.start_time=NOW
upg1.upgrade_node=localhost
upg1.restoration=yes
# upg1.target_cdb=cdb19     # chuyển non-CDB thành PDB của cdb19 sau khi nâng cấp
```

```bash title="Các chế độ AutoUpgrade"
java -jar $ORACLE_HOME/rdbms/admin/autoupgrade.jar -create_sample_file config   # tạo file mẫu
java -jar autoupgrade.jar -config upg.cfg -mode analyze   # chỉ kiểm tra, không đổi gì, có báo cáo
java -jar autoupgrade.jar -config upg.cfg -mode fixups    # chạy fixup trước nâng cấp
java -jar autoupgrade.jar -config upg.cfg -mode deploy    # toàn bộ: analyze, fixups, upgrade, post
java -jar autoupgrade.jar -config upg.cfg -mode upgrade   # chỉ bước upgrade (DB đã ở target home)
# Trong console: lsj, status -job 100, resume -job 100, abort -job 100
```

- Nên tải `autoupgrade.jar` mới nhất từ My Oracle Support thay vì dùng bản đi kèm home.
- Mặc định (`restoration=yes`) AutoUpgrade tạo **guaranteed restore point** trước khi nâng cấp để quay lui (`-restore -jobs n`). Cần FRA đủ chỗ.
- AutoUpgrade không tăng `COMPATIBLE` trừ khi cấu hình; sau khi nâng `COMPATIBLE` thì **không** quay lại bằng flashback/downgrade được nữa.

#### Sau nâng cấp

- Chạy `utlrp.sql` (biên dịch lại object invalid), `utlusts.sql` (tóm tắt trạng thái), `postupgrade_fixups.sql` (nếu nâng cấp thủ công).
- Nâng time zone file (`DBMS_DST`) nếu cần, thu thập dictionary statistics.
- Đổi `COMPATIBLE` = `19.0.0` khi đã chắc không cần quay lui; drop restore point.

### Oracle Restart

**Oracle Restart** là Oracle Grid Infrastructure cho một máy đơn (standalone server). Daemon **OHASD** giám sát và tự khởi động lại các thành phần đã đăng ký: database instance, listener, ASM instance, disk group, database service, ONS. Khi máy boot, thành phần được khởi động theo thứ tự phụ thuộc (ASM → disk group → database → service). Oracle Restart **không** failover sang máy khác (đó là RAC/Clusterware).

- Cài Grid Infrastructure (standalone, thường kèm ASM) **trước**, rồi cài database home; DBCA/NETCA tự đăng ký thành phần. Nếu database có trước, đăng ký thủ công bằng `srvctl add`.
- Dùng `srvctl` từ đúng home của thành phần (database dùng `srvctl` trong DB home).

```bash title="srvctl và crsctl"
srvctl add database -db orcl -oraclehome /u01/app/oracle/product/19.0.0/dbhome_1 \
       -spfile +DATA/ORCL/spfileorcl.ora -diskgroup DATA,FRA
srvctl config database -db orcl
srvctl start database -db orcl
srvctl status database -db orcl
srvctl stop listener
srvctl add service -db orcl -service sales_svc -pdb pdb1
srvctl start service -db orcl -service sales_svc
crsctl check has            # Oracle High Availability Services có chạy không
crsctl stat res -t          # trạng thái mọi resource
crsctl stop has / crsctl start has
crsctl disable has / crsctl enable has   # tự khởi động khi boot
```

Khởi động/dừng database bằng SQL*Plus vẫn được Oracle Restart ghi nhận, nhưng `srvctl` được khuyến nghị (dịch vụ và phụ thuộc được xử lý đúng).

### Gỡ cài đặt

Dùng `$ORACLE_HOME/deinstall/deinstall` (không xóa thư mục thủ công) để inventory được cập nhật đúng.

## Lệnh và view thường dùng

| Mục đích | Lệnh/View |
|---|---|
| Phiên bản database | `SELECT banner_full FROM v$version`, `V$INSTANCE.VERSION_FULL` (18c+) |
| Thành phần đã cài | `DBA_REGISTRY` |
| Patch SQL đã áp | `DBA_REGISTRY_SQLPATCH` |
| Patch trong Oracle home | `opatch lsinventory`, `opatch lspatches` |
| Danh sách home trong inventory | `/u01/app/oraInventory/ContentsXML/inventory.xml` |
| Database của máy | `/etc/oratab` |
| Trạng thái Oracle Restart | `crsctl stat res -t`, `srvctl status ...` |

```sql title="Sau patch/nâng cấp"
SQL> SELECT version_full FROM v$instance;
VERSION_FULL
-----------------
19.21.0.0.0

SQL> SELECT comp_id, version, status FROM dba_registry WHERE status <> 'VALID';
no rows selected
```

## Điểm hay ra thi

- Từ 18c cài image-based: giải nén zip vào chính `ORACLE_HOME` rồi chạy `runInstaller`.
- `orainstRoot.sh` chỉ chạy lần cài đầu trên máy (khi tạo inventory); `root.sh` chạy cho mỗi home.
- `runInstaller -createGoldImage -destinationLocation` tạo gold image; `-applyRU` vá trước khi cài.
- Sau `opatch apply` phải chạy `datapatch` (DB và PDB đang mở) để áp phần SQL; kiểm tra `DBA_REGISTRY_SQLPATCH`.
- Nâng cấp trực tiếp lên 19c từ 11.2.0.4, 12.1.0.2, 12.2.0.1, 18c.
- AutoUpgrade `-mode analyze` không thay đổi database; `deploy` làm toàn bộ quy trình.
- Nâng `COMPATIBLE` là không thể đảo ngược; giữ guaranteed restore point tới khi chắc chắn.
- Oracle Restart = Grid Infrastructure cho máy đơn, OHASD, tự khởi động lại thành phần; không failover.
- `srvctl` chạy từ home tương ứng với thành phần; `crsctl` quản lý stack HAS.
- SYSBACKUP, SYSDG, SYSKM, SYSRAC tương ứng các nhóm OS backupdba, dgdba, kmdba, racdba.

## Khác biệt 12c → 19c

- 12c: cài từ thư mục stage (`runInstaller` trong `database/`); 18c+ image-based, gold image, read-only Oracle home.
- 12.2: thêm nhóm OS `racdba` (SYSRAC).
- 19c: installer tự chạy root scripts (ROOT/SUDO), DBCA `-createDuplicateDB`, clone/relocate PDB silent; AutoUpgrade là công cụ khuyến nghị; RU thay cho PSU/BP (từ 12.2 trở đi).

## Tự kiểm tra

1. Bạn cần dựng 20 máy chủ cùng Oracle home 19.21 có hai one-off patch. Quy trình nhanh và nhất quán nhất?
2. Sau khi `opatch apply` RU, PDB `HR` (lúc đó đang đóng) mở ra với cảnh báo. Vì sao và xử lý thế nào?
3. Database 12.1.0.1 có nâng cấp trực tiếp lên 19c được không?
4. Kể bốn chế độ của AutoUpgrade và chế độ nào an toàn chạy trên production giờ làm việc.
5. Máy đơn có ASM, database và listener. Sau khi server reboot bạn muốn mọi thứ tự lên đúng thứ tự. Cần gì?

<details><summary>Đáp án</summary>

1. Cài một home, áp RU + one-off (hoặc `runInstaller -applyRU ... -applyOneOffs ...`), tạo gold image bằng `-createGoldImage`, rồi cài silent bằng gold image + response file trên 20 máy, chạy root scripts (hoặc để installer tự chạy qua sudo).
2. Phần SQL của patch chưa áp vào HR vì nó đóng khi chạy datapatch; xem `PDB_PLUG_IN_VIOLATIONS`, mở HR rồi chạy lại `datapatch -verbose`.
3. Không; phải lên một bản trung gian được hỗ trợ (ví dụ 12.1.0.2 hoặc 12.2.0.1/18c) rồi mới lên 19c.
4. `analyze`, `fixups`, `deploy`, `upgrade`. `analyze` chỉ đọc, an toàn trên production.
5. Oracle Restart (Grid Infrastructure cho standalone server) với ASM, listener, database đăng ký (`srvctl add ...`) và `crsctl enable has` để HAS tự khởi động khi boot.

</details>

## Liên kết

- Lab: chưa có lab riêng cho bài này (chủ dự án đã có môi trường lab).
- Luyện câu hỏi: [/luyen-thi/?exam=1z0-083&topic=install-upgrade](/luyen-thi/?exam=1z0-083&topic=install-upgrade)
- Database Installation Guide for Linux 19c: https://docs.oracle.com/en/database/oracle/oracle-database/19/ladbi/
- Database Upgrade Guide 19c (AutoUpgrade): https://docs.oracle.com/en/database/oracle/oracle-database/19/upgrd/
- Administrator's Guide 19c, "Configuring Automatic Restart of an Oracle Database": https://docs.oracle.com/en/database/oracle/oracle-database/19/admin/
