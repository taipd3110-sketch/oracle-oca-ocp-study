---
title: ASM và Grid Infrastructure
description: Lệnh asmcmd, quản lý diskgroup, crsctl, srvctl, OCR, voting disk và kiểm tra cluster trên Oracle Grid Infrastructure 19c.
sidebar:
  order: 11
---

Lệnh Grid/ASM chạy bằng user `grid` (owner Grid home) với môi trường `ORACLE_SID=+ASM` (RAC: `+ASM1`, `+ASM2`...). Lệnh `crsctl` thao tác stack (start/stop CRS) cần `root`. Kiến trúc: [ASM và Grid Infrastructure](/architectures/asm-grid-infrastructure/), [RAC](/architectures/rac/).

## Kiểm tra nhanh cluster

```bash
crsctl check cluster -all              # CRS, CSS, EVM trên mọi node
crsctl check crs
crsctl stat res -t                     # mọi resource dạng bảng
crsctl stat res -t -init               # resource tầng thấp (ohasd)
olsnodes -n -s -t                      # danh sách node, trạng thái
crsctl query crs activeversion
crsctl query crs softwareversion
crsctl query crs releasepatch          # patch level
```

## Bật, tắt stack (root)

```bash
crsctl stop crs                        # dừng toàn bộ stack trên node này
crsctl start crs
crsctl stop cluster -all               # dừng cluster (giữ ohasd)
crsctl start cluster -all
crsctl disable crs                     # không tự khởi động khi boot
crsctl enable crs
crsctl config crs
```

Oracle Restart (single node): `crsctl stop has`, `crsctl start has`.

## srvctl: database, instance, service, listener

```bash
srvctl status database -db ORCL -verbose
srvctl config database -db ORCL
srvctl start database -db ORCL
srvctl stop database -db ORCL -stopoption immediate
srvctl start instance -db ORCL -instance ORCL1
srvctl stop instance -db ORCL -node rac1 -stopoption immediate
srvctl start database -db ORCL -startoption mount

srvctl modify database -db ORCL -spfile +DATA/ORCL/spfileorcl.ora -pwfile +DATA/ORCL/orapworcl
srvctl modify database -db ORCL -policy AUTOMATIC        # AUTOMATIC | MANUAL | NORESTART

srvctl status listener
srvctl status scan
srvctl status scan_listener
srvctl config scan
srvctl status nodeapps
srvctl status asm -detail
srvctl status diskgroup -diskgroup DATA

srvctl add service -db ORCL -service app_svc -pdb pdb1 -preferred ORCL1,ORCL2 -failovertype TRANSACTION -commit_outcome TRUE
srvctl status service -db ORCL
```

Đăng ký database tạo tay vào Grid:

```bash
srvctl add database -db ORCL -oraclehome /u01/app/oracle/product/19.0.0/dbhome_1 \
  -spfile +DATA/ORCL/spfileorcl.ora -dbtype RAC
srvctl add instance -db ORCL -instance ORCL1 -node rac1
srvctl add instance -db ORCL -instance ORCL2 -node rac2
```

## asmcmd

```bash
asmcmd lsdg                    # diskgroup: Type, Total_MB, Free_MB, Usable_file_MB, Offline_disks
asmcmd lsdsk -k -G DATA        # disk thuộc diskgroup
asmcmd lsdsk --candidate -p    # disk sẵn sàng thêm (header CANDIDATE/PROVISIONED)
asmcmd ls -l +DATA/ORCL/DATAFILE
asmcmd du +DATA/ORCL
asmcmd find +DATA "*spfile*"
asmcmd cp +DATA/ORCL/spfileorcl.ora /tmp/spfileorcl.ora
asmcmd lsop                    # rebalance đang chạy
asmcmd iostat -G DATA 5
asmcmd lsct DATA               # client (instance DB) đang dùng diskgroup
asmcmd spget                   # vị trí spfile ASM
asmcmd pwget --asm
asmcmd afd_lsdsk               # ASM Filter Driver
```

## Diskgroup (SQL trên instance ASM, kết nối SYSASM)

```bash
sqlplus / as sysasm
```

```sql
SELECT group_number, name, type, state, total_mb, free_mb, usable_file_mb,
       offline_disks, compatibility, database_compatibility
FROM   v$asm_diskgroup;

SELECT group_number, disk_number, name, path, failgroup, header_status,
       mount_status, mode_status, state, total_mb, free_mb
FROM   v$asm_disk
ORDER  BY group_number, disk_number;

-- Tạo diskgroup NORMAL redundancy, hai failgroup
CREATE DISKGROUP data NORMAL REDUNDANCY
  FAILGROUP fg1 DISK '/dev/oracleasm/disks/DATA01', '/dev/oracleasm/disks/DATA02'
  FAILGROUP fg2 DISK '/dev/oracleasm/disks/DATA03', '/dev/oracleasm/disks/DATA04'
  ATTRIBUTE 'compatible.asm' = '19.0.0.0.0', 'compatible.rdbms' = '19.0.0.0.0',
            'au_size' = '4M';

-- Thêm, bỏ disk (tự rebalance)
ALTER DISKGROUP data ADD DISK '/dev/oracleasm/disks/DATA05' REBALANCE POWER 8;
ALTER DISKGROUP data DROP DISK data_0004 REBALANCE POWER 8;
ALTER DISKGROUP data REBALANCE POWER 16;
SELECT group_number, operation, state, power, sofar, est_work, est_minutes FROM v$asm_operation;

-- Mount/dismount
ALTER DISKGROUP fra MOUNT;
ALTER DISKGROUP fra DISMOUNT;

-- Thời gian chờ disk offline trước khi drop (mặc định 3.6h)
ALTER DISKGROUP data SET ATTRIBUTE 'disk_repair_time' = '8h';
ALTER DISKGROUP data ONLINE DISK data_0002;

-- Kiểm tra metadata
ALTER DISKGROUP data CHECK;
```

Cột cần chú ý: `HEADER_STATUS` = `MEMBER` (đã thuộc diskgroup), `CANDIDATE`/`PROVISIONED` (sẵn sàng), `FORMER` (từng thuộc diskgroup đã drop). `USABLE_FILE_MB` âm nghĩa là không đủ chỗ để tái tạo redundancy khi mất một failgroup.

## Chuẩn bị disk cho ASM

```bash
# ASM Filter Driver (khuyến nghị 19c, chạy root)
asmcmd afd_label DATA01 /dev/sdb1 --init
asmcmd afd_lslbl

# Hoặc ASMLib (oracleasm)
oracleasm createdisk DATA01 /dev/sdb1
oracleasm scandisks
oracleasm listdisks

# Hoặc udev rule (đặt owner grid:asmadmin, mode 0660)
```

## OCR, voting disk, OLR

```bash
crsctl query css votedisk
ocrcheck                               # root: kiểm tra toàn vẹn OCR
ocrcheck -local                        # OLR
ocrconfig -showbackup
ocrconfig -manualbackup                # root
ocrconfig -add +OCRVOTE2               # thêm vị trí OCR
crsctl replace votedisk +OCRVOTE       # chuyển voting disk sang diskgroup khác
```

OCR được backup tự động 4 giờ một lần (giữ bản 4h, ngày, tuần) trên node master.

## Mạng cluster

```bash
oifcfg getif                           # public / cluster_interconnect
srvctl config network
srvctl config vip -node rac1
crsctl get css misscount               # timeout heartbeat mạng (mặc định 30s)
crsctl get css disktimeout
```

## Kiểm tra trước/sau cài đặt (cluvfy)

```bash
./runcluvfy.sh stage -pre crsinst -n rac1,rac2 -verbose       # trước khi cài Grid
cluvfy stage -post crsinst -n all
cluvfy comp nodecon -n all
cluvfy comp clocksync -n all
```

## Log quan trọng

| Thành phần | Vị trí (19c) |
| --- | --- |
| Alert log Clusterware | `$ORACLE_BASE/diag/crs/<host>/crs/trace/alert.log` |
| Trace CRSD, OCSSD | `$ORACLE_BASE/diag/crs/<host>/crs/trace/` |
| Alert log ASM | `$ORACLE_BASE/diag/asm/+asm/+ASM1/trace/alert_+ASM1.log` |
| Thu thập để mở SR | `tfactl diagcollect -since 2h` (Trace File Analyzer, đi kèm 19c) |

## Patch Grid (tham khảo)

```bash
# Grid home, chạy root, áp Release Update cho cả Grid và DB home trên node
$GRID_HOME/OPatch/opatchauto apply /u01/stage/<RU_patch_dir>
$GRID_HOME/OPatch/opatch lspatches
```

Sau khi patch DB home: chạy `datapatch -verbose` một lần cho database (CDB và các PDB đang mở).

## Liên kết

- [ASM và Grid Infrastructure](/architectures/asm-grid-infrastructure/), [RAC](/architectures/rac/), [Oracle Restart](/architectures/oracle-restart/)
- [Automatic Storage Management Administrator's Guide 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/ostmg/)
- [Clusterware Administration and Deployment Guide 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/cwadd/)
