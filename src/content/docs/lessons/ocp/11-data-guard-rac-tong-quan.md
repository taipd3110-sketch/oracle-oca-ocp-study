---
title: "Ngày 26 · Data Guard, RAC, ASM tổng quan"
description: Nắm bức tranh tổng thể các giải pháp HA/DR của Oracle 19c (ASM, Oracle Restart, RAC, Data Guard, Flashback) để chọn đúng giải pháp và trả lời câu hỏi tổng quan trong 1Z0-083.
sidebar:
  order: 11
---

## Mục tiêu

Sau bài này bạn:

- Nhắc lại được các thành phần cơ bản của ASM (disk group, redundancy, failure group, rebalance) và vai trò của Oracle Restart.
- Mô tả kiến trúc RAC: nhiều instance trên một database, Cache Fusion, SCAN, VIP và service.
- Phân biệt physical, logical và snapshot standby; SYNC và ASYNC; ba protection mode của Data Guard.
- Phân biệt switchover và failover, biết Data Guard Broker, Active Data Guard và Far Sync dùng để làm gì.
- Chọn giải pháp phù hợp theo yêu cầu RPO/RTO (RPO: lượng dữ liệu chấp nhận mất; RTO: thời gian chấp nhận ngừng dịch vụ).

> **Phạm vi:** 1Z0-083 không đi sâu vào cài đặt RAC hay Data Guard, nhưng các chủ đề ASM, Oracle Restart, Flashback và khái niệm HA thường xuất hiện dưới dạng câu hỏi "chọn phát biểu đúng". Bài này tập trung vào khái niệm; phần cài đặt chi tiết nằm ở trang [RAC](/architectures/rac/) và [Data Guard](/architectures/data-guard/).

## Khái niệm chính

### Bức tranh HA/DR của Oracle

Oracle gọi tổng thể các thực hành này là **MAA (Maximum Availability Architecture)**. Mỗi lớp bảo vệ một loại sự cố khác nhau:

| Sự cố | Giải pháp chính | Ghi chú |
|---|---|---|
| Hỏng đĩa | ASM mirroring (NORMAL/HIGH redundancy) | Trong cùng một server/cluster |
| Process/instance chết | Oracle Restart (single instance), RAC (cluster) | Restart tự khởi động lại; RAC có instance khác phục vụ tiếp |
| Hỏng server | RAC | Các node còn lại tiếp tục chạy |
| Mất cả site, hỏng storage dùng chung | Data Guard | Bản sao ở nơi khác, storage riêng |
| Lỗi người dùng (xóa nhầm, update sai) | Flashback (Query, Table, Drop, Database) | Data Guard không chống được vì lỗi được nhân bản sang standby |
| Hỏng block, mất file | RMAN backup/recovery | Luôn cần, dù có các giải pháp trên |

### ASM nhắc lại

**ASM (Automatic Storage Management)** là volume manager và file system riêng cho file Oracle, chạy như một instance đặc biệt (`INSTANCE_TYPE=ASM`, tên thường là `+ASM`) thuộc Grid Infrastructure.

- **Disk group**: tập hợp các ASM disk; file được chia thành extent và trải đều (stripe) trên mọi disk trong group.
- **Redundancy**: `EXTERNAL` (không mirror, dựa vào RAID của storage), `NORMAL` (2 bản), `HIGH` (3 bản). Từ 12.2 có thêm `FLEX` và `EXTENDED`.
- **Failure group**: nhóm disk có thể hỏng cùng lúc (cùng controller). ASM đặt các bản mirror ở failure group khác nhau.
- **Rebalance**: khi thêm/bớt disk, ASM tự di chuyển extent để cân bằng; tốc độ điều khiển bởi `ASM_POWER_LIMIT` hoặc mệnh đề `REBALANCE POWER n`.
- Tham số instance ASM: `ASM_DISKSTRING` (nơi tìm disk), `ASM_DISKGROUPS` (disk group tự mount khi khởi động).
- Process: `RBAL` điều phối rebalance, `ARBn` thực hiện di chuyển extent; database instance dùng `ASMB` để liên lạc với instance ASM.

### Oracle Restart

**Oracle Restart** là Grid Infrastructure cho **một server** (standalone). Daemon **OHAS** (Oracle High Availability Services) theo dõi và tự khởi động lại các tài nguyên đã đăng ký: database instance, listener, ASM instance, disk group, service. Thứ tự phụ thuộc được tôn trọng (ASM lên trước database).

- Quản lý bằng `srvctl` (tài nguyên Oracle) và `crsctl` (stack Grid Infrastructure).
- Nếu bạn `SHUTDOWN` database bằng SQL*Plus, Oracle Restart hiểu đó là dừng có chủ ý và **không** tự khởi động lại; chỉ khởi động lại khi tài nguyên chết bất thường.
- Oracle Restart **không** chuyển database sang server khác — đó là việc của RAC hoặc Data Guard. Chi tiết: [Oracle Restart](/architectures/oracle-restart/).

### RAC (Real Application Clusters)

**RAC** là kiến trúc **nhiều instance (mỗi node một instance) cùng mở một database** nằm trên shared storage (thường là ASM). Mất một node, các instance còn lại vẫn phục vụ.

```text
   Client ──> SCAN (3 IP) ──> SCAN listener ──> local listener (VIP)
                                   │
        ┌──────────────┐  interconnect  ┌──────────────┐
        │ Node1: orcl1 │<──────────────>│ Node2: orcl2 │
        │ SGA, LMS...  │  Cache Fusion  │ SGA, LMS...  │
        └──────┬───────┘                └──────┬───────┘
               └──────── Shared storage (ASM) ─┘
          datafile, control file, redo thread 1+2, undo 1+2, OCR, voting disk
```

Các điểm cốt lõi:

- **Clusterware** (thuộc Grid Infrastructure) quản lý membership; **voting disk** quyết định node nào ở lại khi mất liên lạc (tránh split-brain), **OCR** lưu cấu hình cluster.
- Mỗi instance có **redo thread riêng** và **undo tablespace riêng**, nhưng datafile và control file dùng chung.
- **Cache Fusion**: khi instance A cần một block đang nằm trong buffer cache của instance B, block được chuyển qua **private interconnect** thay vì ghi xuống đĩa rồi đọc lại. Điều phối bởi **GCS** (Global Cache Service, process `LMSn`) và **GES** (Global Enqueue Service, `LMD`); `LMON` giám sát cluster và phục hồi tài nguyên global.
- **VIP**: mỗi node có một virtual IP; khi node chết VIP chuyển sang node khác để client nhận lỗi ngay thay vì chờ TCP timeout.
- **SCAN (Single Client Access Name)**: một tên DNS phân giải ra (khuyến nghị) 3 IP, mỗi IP có một SCAN listener. Client chỉ cần biết tên SCAN, không cần sửa connect string khi thêm/bớt node.
- **Service**: tên logic đại diện cho một workload, cấu hình instance `preferred`/`available`. Khi instance preferred chết, service chuyển sang instance available. Luôn kết nối qua service, không qua SID.

### Data Guard

**Data Guard** duy trì một hoặc nhiều **standby database** (bản sao của **primary**) bằng cách gửi redo từ primary sang standby và áp dụng ở đó. Standby có storage riêng, thường ở site khác. Một primary có thể có tới 30 standby trực tiếp.

**Ba loại standby:**

| Loại | Cách áp dụng | Mở được không | Ghi chú |
|---|---|---|---|
| Physical | **Redo Apply** (process `MRP0`), giống block-for-block với primary | MOUNT; hoặc READ ONLY (cần Active Data Guard nếu vừa mở vừa apply) | Phổ biến nhất, hỗ trợ mọi kiểu dữ liệu |
| Logical | **SQL Apply** (`LSP0`): redo được chuyển thành SQL rồi chạy lại | READ WRITE (các bảng được bảo vệ không cho sửa) | Có giới hạn kiểu dữ liệu; dùng cho rolling upgrade |
| Snapshot | Là physical standby tạm chuyển sang READ WRITE | READ WRITE | **Vẫn nhận** redo nhưng **không apply**; khi chuyển lại physical thì mọi thay đổi bị hủy (dùng flashback/guaranteed restore point) |

**Redo transport:**

- `SYNC`: primary chờ standby xác nhận đã nhận redo trước khi commit hoàn tất — không mất dữ liệu nhưng tăng độ trễ commit.
- `ASYNC`: primary không chờ — hiệu năng tốt, có thể mất một ít dữ liệu khi sự cố.
- `AFFIRM`/`NOAFFIRM`: standby xác nhận sau khi đã ghi redo xuống **standby redo log** trên đĩa, hay ngay khi nhận vào bộ nhớ. `SYNC NOAFFIRM` gọi là **FastSync**.
- Standby cần **standby redo log** (SRL) để nhận redo theo thời gian thực; mặc định 19c dùng real-time apply khi có SRL.

**Protection mode:**

| Mode | Transport | Khi standby không phản hồi |
|---|---|---|
| Maximum Protection | SYNC AFFIRM | Primary **tự shutdown** nếu không ghi được redo tới ít nhất một standby đồng bộ |
| Maximum Availability | SYNC (AFFIRM hoặc NOAFFIRM) | Primary tiếp tục chạy, tạm hoạt động như Maximum Performance, tự đồng bộ lại khi standby trở lại |
| Maximum Performance (mặc định) | ASYNC | Primary không bị ảnh hưởng |

**Role transition:**

- **Switchover**: chuyển vai có kế hoạch (bảo trì, test DR); primary cũ thành standby, **không mất dữ liệu**, cả hai database vẫn còn trong cấu hình.
- **Failover**: khi primary hỏng; standby thành primary, **có thể mất dữ liệu** tùy protection mode. Primary cũ phải được **reinstate** (nhanh nếu bật Flashback Database) hoặc tạo lại.
- **Fast-Start Failover (FSFO)**: Broker tự failover khi một tiến trình **observer** (chạy ở máy thứ ba) phát hiện primary mất.

**Data Guard Broker** quản lý cấu hình bằng `DGMGRL` hoặc Enterprise Manager. Bật bằng `DG_BROKER_START=TRUE`, process nền **DMON**, cấu hình lưu trong file `DG_BROKER_CONFIG_FILE1/2`. Khi đã dùng Broker, hãy đổi thuộc tính qua Broker thay vì `ALTER SYSTEM` trực tiếp. Lệnh tra cứu: [sổ tay Data Guard Broker](/commands/data-guard-broker/).

**Active Data Guard** (option có license riêng) cho phép physical standby **mở READ ONLY trong khi vẫn apply redo** (real-time query), offload báo cáo và backup, tự sửa block hỏng (automatic block media recovery). 19c thêm **DML redirection** (`ADG_REDIRECT_DML`): DML ngẫu nhiên chạy trên standby được chuyển về primary.

**Far Sync**: một instance nhẹ chỉ có control file và standby redo log, **không có datafile**, đặt gần primary. Primary gửi SYNC tới Far Sync (độ trễ thấp), Far Sync chuyển tiếp ASYNC tới standby ở xa — đạt zero data loss qua khoảng cách lớn. Far Sync thuộc Active Data Guard.

### Flashback và Data Guard phối hợp

- **Reinstate sau failover**: nếu primary cũ bật Flashback Database, Broker dùng `FLASHBACK DATABASE` để đưa nó về trước thời điểm failover rồi biến thành standby, khỏi phải tạo lại từ backup.
- **Snapshot standby** dựa trên guaranteed restore point: chuyển về physical sẽ flashback toàn bộ thay đổi rồi apply phần redo đã tích lũy.
- **Chống lỗi người dùng**: standby nhận cả lỗi của primary. Có thể đặt độ trễ apply (thuộc tính `DelayMins` trong Broker), nhưng cách hiện đại là bật Flashback Database trên standby.
- **19c**: restore point tạo trên primary được tự động tạo trên standby; khi primary bị flashback, physical standby (đang mount) cũng tự flashback theo thay vì phải làm tay.

### Khi nào dùng giải pháp nào

| Yêu cầu | Lựa chọn |
|---|---|
| Single server, muốn tự khởi động lại sau crash | Oracle Restart (+ ASM) |
| Không chấp nhận downtime khi hỏng một server, cần scale-out | RAC |
| Chống mất site, RPO gần 0 | Data Guard SYNC, Maximum Availability (khoảng cách xa: thêm Far Sync) |
| DR rẻ, chấp nhận mất vài giây dữ liệu | Data Guard ASYNC, Maximum Performance |
| Offload báo cáo/backup sang standby | Active Data Guard |
| Test trên dữ liệu thật rồi bỏ đi | Snapshot standby |
| Cả HA cục bộ lẫn DR | RAC ở primary + Data Guard sang site DR (mô hình MAA chuẩn) |

## Lệnh và view thường dùng

| Mục đích | Lệnh/View |
|---|---|
| Trạng thái disk group | `V$ASM_DISKGROUP`, `asmcmd lsdg` |
| Trạng thái tài nguyên Grid | `crsctl stat res -t` |
| Trạng thái database RAC/Restart | `srvctl status database -d <db_unique_name>` |
| Cấu hình SCAN | `srvctl config scan`, `srvctl status scan_listener` |
| Vai trò và protection mode | `V$DATABASE` (`DATABASE_ROLE`, `PROTECTION_MODE`, `OPEN_MODE`) |
| Độ trễ transport/apply | `V$DATAGUARD_STATS` |
| Process Data Guard | `V$DATAGUARD_PROCESS` (thay `V$MANAGED_STANDBY` đã deprecated từ 12.2) |
| Tổng quan cấu hình Broker | `DGMGRL> SHOW CONFIGURATION;` |

```sql title="Kiểm tra vai trò database"
SELECT database_role, protection_mode, open_mode FROM v$database;

-- DATABASE_ROLE     PROTECTION_MODE       OPEN_MODE
-- ----------------  --------------------  --------------------
-- PHYSICAL STANDBY  MAXIMUM PERFORMANCE   READ ONLY WITH APPLY
```

```text title="Switchover bằng Broker"
DGMGRL> SHOW CONFIGURATION;
DGMGRL> VALIDATE DATABASE 'orcl_stby';
DGMGRL> SWITCHOVER TO 'orcl_stby';
-- Sau failover (primary cũ đã bật Flashback Database):
DGMGRL> REINSTATE DATABASE 'orcl_prim';
```

## Điểm hay ra thi

- ASM `EXTERNAL` redundancy **không** mirror; mất một disk là mất disk group nếu storage bên dưới không có RAID.
- Bản mirror của ASM luôn nằm ở **failure group khác**, không chỉ là disk khác.
- Oracle Restart chỉ dành cho **một server**; nó khởi động lại tài nguyên nhưng không failover sang máy khác.
- Database tắt bằng `SHUTDOWN` thủ công sẽ **không** được Oracle Restart tự bật lại.
- Trong RAC mỗi instance có redo thread và undo tablespace riêng; datafile và control file dùng chung.
- Cache Fusion chuyển block qua **interconnect**, không qua đĩa.
- Snapshot standby **vẫn nhận** redo nhưng **không áp dụng** cho tới khi chuyển về physical standby.
- Maximum Protection làm primary **shutdown** khi không standby đồng bộ nào phản hồi; Maximum Availability thì không.
- Switchover không mất dữ liệu; failover có thể mất, và reinstate nhanh cần **Flashback Database** trên primary cũ.
- Mở physical standby READ ONLY **trong khi apply redo** cần license Active Data Guard; Far Sync cũng vậy.

## Khác biệt 12c → 19c

- `V$MANAGED_STANDBY` deprecated từ 12.2, dùng `V$DATAGUARD_PROCESS`.
- 19c: DML redirection trên Active Data Guard (`ADG_REDIRECT_DML`).
- 19c: restore point và flashback trên primary tự lan sang physical standby.
- 19c: Broker có `EXPORT CONFIGURATION`/`IMPORT CONFIGURATION` và lệnh `VALIDATE` mở rộng (cần kiểm tra chi tiết cú pháp trong Data Guard Broker 19c).
- ASM: `FLEX` và `EXTENDED` redundancy có từ 12.2.

## Tự kiểm tra

1. Công ty chỉ có một server, muốn database và listener tự bật lại sau khi process bị kill. Giải pháp nào đủ và rẻ nhất?

<details><summary>Đáp án</summary>

Oracle Restart (Grid Infrastructure cho standalone server). RAC hay Data Guard là thừa cho yêu cầu này.

</details>

2. Vì sao RAC không bảo vệ được khi storage dùng chung bị hỏng?

<details><summary>Đáp án</summary>

Mọi instance RAC cùng mở **một** database trên shared storage. Storage hỏng thì cả cluster mất dữ liệu; cần Data Guard (storage riêng) hoặc backup để phục hồi.

</details>

3. Primary chạy Maximum Availability, đường mạng tới standby đứt 10 phút. Điều gì xảy ra với primary và dữ liệu?

<details><summary>Đáp án</summary>

Primary tiếp tục phục vụ, tạm thời không đồng bộ. Khi mạng có lại, redo còn thiếu được gửi bù (gap resolution) và cấu hình quay về đồng bộ. Nếu primary hỏng trong 10 phút đó thì failover có thể mất dữ liệu.

</details>

4. Đội QA muốn test một bản release trên dữ liệu production thật trong 2 ngày rồi bỏ toàn bộ thay đổi, nhưng vẫn giữ khả năng DR. Dùng gì?

<details><summary>Đáp án</summary>

Chuyển physical standby thành **snapshot standby**. Nó mở READ WRITE cho QA, vẫn nhận redo từ primary; khi chuyển về physical, thay đổi của QA bị hủy và redo tích lũy được apply. Lưu ý trong thời gian đó RTO dài hơn vì redo chưa được apply.

</details>

5. Sau một failover, làm sao biến primary cũ thành standby mà không phải restore lại từ backup?

<details><summary>Đáp án</summary>

Nếu primary cũ đã bật Flashback Database, dùng `REINSTATE DATABASE` trong DGMGRL: Broker flashback nó về SCN trước failover rồi chuyển thành standby của primary mới. Không bật flashback thì phải tạo lại standby.

</details>

## Liên kết

- Mô hình chi tiết: [RAC](/architectures/rac/), [Data Guard](/architectures/data-guard/), [ASM và Grid Infrastructure](/architectures/asm-grid-infrastructure/), [Oracle Restart](/architectures/oracle-restart/)
- Sổ tay lệnh: [Data Guard Broker](/commands/data-guard-broker/), [ASM và Grid](/commands/asm-grid/)
- Luyện câu hỏi: [/luyen-thi/?exam=1z0-083&topic=asm-storage](/luyen-thi/?exam=1z0-083&topic=asm-storage)
- Tài liệu Oracle 19c: [Data Guard Concepts and Administration](https://docs.oracle.com/en/database/oracle/oracle-database/19/sbydb/), [Real Application Clusters Administration and Deployment Guide](https://docs.oracle.com/en/database/oracle/oracle-database/19/racad/), [Automatic Storage Management Administrator's Guide](https://docs.oracle.com/en/database/oracle/oracle-database/19/ostmg/), [High Availability Overview](https://docs.oracle.com/en/database/oracle/oracle-database/19/haovw/)
