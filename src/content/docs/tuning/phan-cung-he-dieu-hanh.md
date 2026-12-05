---
title: Phần cứng và hệ điều hành
description: Định cỡ CPU/RAM/storage, cấu hình Oracle Linux 8 (kernel parameter, limits, HugePages, I/O, network) và các công cụ theo dõi OS cho Oracle Database 19c.
sidebar:
  order: 3
---

## Định nghĩa và khi nào dùng

Tuning ở tầng phần cứng và hệ điều hành (OS) là đảm bảo Oracle có đủ CPU, bộ nhớ, I/O và mạng, và OS không tự tạo nút thắt (swap, page table phình to, I/O scheduler sai, giới hạn file descriptor quá thấp). Trang này giả định **Oracle Database 19c trên Oracle Linux 8 (OL8)**; RHEL 8 gần như giống hệt.

Khi nào cần xem: trước khi cài database mới, khi chuyển máy hoặc storage, khi AWR cho thấy thời gian nằm ngoài database (`DB CPU` thấp nhưng `os load` cao, wait I/O với latency bất thường) hoặc khi alert log báo không dùng được Large Pages. Phần tham số bộ nhớ của instance nằm ở [Bộ nhớ và tham số khởi tạo](/tuning/tham-so-bo-nho/); phần ASM và Grid Infrastructure ở [ASM và Grid Infrastructure](/architectures/asm-grid-infrastructure/).

## Định cỡ phần cứng: OLTP và DW

| Tài nguyên | OLTP (nhiều transaction ngắn) | DW / báo cáo (scan lớn, parallel) |
| --- | --- | --- |
| CPU | Nhiều core cho concurrency; tốc độ xung nhịp cao giúp latency từng câu | Nhiều core cho parallel query; throughput quan trọng hơn latency |
| RAM | Ưu tiên buffer cache lớn để giữ working set; PGA vừa phải | PGA lớn cho sort/hash join; buffer cache ít quan trọng hơn (direct path read) |
| Storage | Đo bằng **IOPS** và **latency** (đọc ngẫu nhiên block 8 KB, mục tiêu dưới 1-2 ms trên flash) | Đo bằng **MB/s** (đọc tuần tự block lớn); nhiều đường HBA/đĩa song song |
| Redo | Đĩa riêng, latency ghi thấp (`log file sync` nhạy cảm) | Ít quan trọng hơn, trừ khi nạp dữ liệu lớn có logging |
| Network | Latency thấp tới application server | Băng thông lớn khi nạp ETL, RAC interconnect nhanh |

Vài nguyên tắc thực tế:

- Ước lượng từ số liệu thật (AWR của hệ thống cũ: `DB CPU`, `physical read IO requests`, `redo size` mỗi giây) rồi cộng dư địa 30-50% cho tăng trưởng và giờ cao điểm.
- License Oracle tính theo core (có core factor theo loại CPU), nên mua nhiều core "cho chắc" rất tốn tiền. Một server ít core nhưng nhanh thường kinh tế hơn cho OLTP.
- RAM cho OS và các process ngoài Oracle: để lại ít nhất 10-20% RAM, cộng với SGA + `PGA_AGGREGATE_LIMIT` không vượt quá phần còn lại.
- Storage: đừng chỉ hỏi dung lượng. Hỏi nhà cung cấp IOPS và latency ở block 8 KB, và throughput ở block 1 MB.

## Gói oracle-database-preinstall-19c

Trên OL8, cách nhanh nhất để chuẩn bị OS là cài RPM preinstall. Gói này tạo user `oracle`, các group (`oinstall`, `dba`, `oper`, `backupdba`, `dgdba`, `kmdba`, `racdba`), cài các package phụ thuộc, đặt kernel parameter và limits.

```bash title="Cài preinstall trên Oracle Linux 8"
dnf install -y oracle-database-preinstall-19c
# Xem những gì đã được đặt
cat /etc/sysctl.d/99-oracle-database-preinstall-19c-sysctl.conf
cat /etc/security/limits.d/oracle-database-preinstall-19c.conf
ls /var/log/oracle-database-preinstall-19c/
```

Thư mục log chứa bản backup cấu hình cũ và kết quả từng bước. Trên RHEL không có sẵn RPM này từ repo Red Hat; phải đặt tay theo Installation Guide hoặc tải RPM từ yum.oracle.com (cần kiểm tra điều kiện hỗ trợ).

## Kernel parameter

Giá trị dưới đây là mức tối thiểu theo Oracle Database Installation Guide 19c for Linux; RPM preinstall đặt bằng hoặc cao hơn. Một số giá trị (như `shmmax`, `shmall`) có thể được RPM tính theo RAM của máy, nên luôn đọc file thực tế.

| Parameter | Giá trị tối thiểu / điển hình | Ý nghĩa |
| --- | --- | --- |
| `kernel.shmmax` | ≥ một nửa RAM (RPM thường đặt rất lớn) | Kích thước tối đa một shared memory segment (byte). Nhỏ hơn SGA thì SGA bị chia nhiều segment, không lỗi nhưng không gọn |
| `kernel.shmall` | ≥ tổng SGA tính theo page (4 KB) | Tổng shared memory toàn hệ thống, đơn vị page |
| `kernel.shmmni` | 4096 | Số shared memory segment tối đa |
| `kernel.sem` | `250 32000 100 128` | SEMMSL, SEMMNS, SEMOPM, SEMMNI cho semaphore |
| `fs.file-max` | 6815744 | Tổng file descriptor toàn hệ thống |
| `fs.aio-max-nr` | 1048576 | Số async I/O request đồng thời tối đa |
| `net.ipv4.ip_local_port_range` | `9000 65500` | Dải port tạm cho kết nối đi ra |
| `net.core.rmem_default` / `rmem_max` | 262144 / 4194304 | Buffer nhận socket (byte) |
| `net.core.wmem_default` / `wmem_max` | 262144 / 1048576 | Buffer gửi socket (byte) |

```bash title="Kiểm tra và áp dụng kernel parameter"
sysctl -a 2>/dev/null | grep -E 'kernel.sh(mmax|mall|mmni)|kernel.sem|fs.file-max|fs.aio-max-nr|ip_local_port_range|net.core.[rw]mem'
getconf PAGE_SIZE                 # 4096 trên x86_64, dùng để tính shmall
cat /proc/sys/fs/aio-nr           # số AIO đang dùng, so với aio-max-nr
sysctl --system                   # nạp lại mọi file trong /etc/sysctl.d/
```

Ví dụ tính `shmall` cho SGA 64 GB: 64 × 1024³ / 4096 = 16.777.216 page; giá trị đặt phải lớn hơn con số này (cộng phần shared memory của tiến trình khác).

## Limits cho user oracle (limits.conf)

Giới hạn tài nguyên theo user nằm trong `/etc/security/limits.d/oracle-database-preinstall-19c.conf` (hoặc `/etc/security/limits.conf` nếu đặt tay).

| Item | Soft | Hard | Ghi chú |
| --- | --- | --- | --- |
| `nofile` | 1024 | 65536 | Số file mở mỗi process; nhiều datafile cần cao hơn |
| `nproc` | 16384 | 16384 | Số process/thread của user |
| `stack` | 10240 | 32768 | KB; installer cảnh báo nếu soft stack < 10240 |
| `memlock` | ≥ kích thước HugePages | ≥ kích thước HugePages | KB; RPM đặt theo RAM (khoảng 90%, cần kiểm tra trên máy) |

```bash title="Kiểm tra limit thực tế"
su - oracle -c 'ulimit -Sn; ulimit -Hn; ulimit -Su; ulimit -Ss; ulimit -l'
# Với instance đang chạy: xem limit của process pmon
cat /proc/$(pgrep -f ora_pmon_ORCL)/limits
```

Lưu ý: database khởi động qua Grid Infrastructure (Oracle Restart, RAC) lấy limit từ `ohasd`/`crsd`, không phải từ phiên shell. Kiểm tra `/proc/<pid>/limits` của process thật, đừng tin `ulimit` trong shell.

## HugePages

Mặc định Linux quản lý bộ nhớ theo page 4 KB. Với SGA 64 GB, mỗi server process phải giữ page table ánh xạ hàng triệu page; hàng trăm session có thể chiếm vài GB chỉ cho page table. **HugePages** (page 2 MB trên x86_64) giảm số page, được khóa trong RAM (không bị swap) và giảm áp lực TLB.

Điều kiện: dùng **ASMM** (`SGA_TARGET`) hoặc quản lý tay. **AMM** (`MEMORY_TARGET`) dùng `/dev/shm` nên không tương thích với HugePages.

### Bước 1: tính số HugePages

Oracle Support có script `hugepages_settings.sh` (MOS Doc ID 401749.1) đọc các segment shared memory đang có (`ipcs -m`) khi instance chạy và đề xuất `vm.nr_hugepages`. Ý tưởng của script:

```bash title="Ước lượng nr_hugepages khi instance đang chạy"
HPG_SZ=$(grep Hugepagesize /proc/meminfo | awk '{print $2}')   # KB, thường 2048
NUM_PG=1
for SEG_BYTES in $(ipcs -m | awk '/^0x/ {print $5}'); do
  MIN_PG=$(( SEG_BYTES / (HPG_SZ * 1024) ))
  [ $MIN_PG -gt 0 ] && NUM_PG=$(( NUM_PG + MIN_PG + 1 ))
done
echo "vm.nr_hugepages = $NUM_PG"
```

Cách nhanh khi chưa có instance: `SGA_MAX_SIZE` / 2 MB, cộng thêm vài page dư cho mỗi instance. Ví dụ SGA 64 GB → 32768 page, đặt khoảng 32800. Nếu máy có nhiều instance thì cộng tổng.

### Bước 2: đặt vm.nr_hugepages và memlock

```bash title="Cấu hình HugePages"
echo "vm.nr_hugepages = 32800" > /etc/sysctl.d/97-oracle-hugepages.conf
sysctl --system
grep -i huge /proc/meminfo      # HugePages_Total, HugePages_Free, HugePages_Rsvd
```

`memlock` của user oracle phải lớn hơn hoặc bằng tổng HugePages (tính bằng KB). Đặt HugePages khi máy vừa khởi động là chắc nhất, vì bộ nhớ đã phân mảnh có thể không đủ page liên tục.

### Bước 3: tắt Transparent HugePages (THP)

THP là cơ chế kernel tự gom page 4 KB thành page lớn khi chạy. Oracle khuyến nghị tắt THP vì gây trễ bất thường và rò bộ nhớ trên database.

```bash title="Tắt THP trên OL8"
cat /sys/kernel/mm/transparent_hugepage/enabled     # [never] là đã tắt
grubby --update-kernel=ALL --args="transparent_hugepage=never"
reboot
```

### Bước 4: xác nhận trong alert log

Tham số `USE_LARGE_PAGES` (mặc định `TRUE`): dùng HugePages nếu có, thiếu thì phần còn lại dùng page thường. `ONLY` bắt buộc toàn bộ SGA trong HugePages, không đủ thì instance không lên (an toàn cho production vì phát hiện sai sớm). `FALSE` không dùng.

Khi startup, alert log in một khối "Dump of system resources acquired for SHARED GLOBAL AREA (SGA)" kèm bảng "Supported system pagesize(s)". Dòng cần đọc:

```text title="alert_ORCL.log (rút gọn)"
 Per process system memlock (soft) limit = 128G
 Expected per process system memlock (soft) limit to lock
 instance MAX SHARED GLOBAL AREA (SGA) into memory: 64G
 Available system pagesizes:
  4K, 2048K
 Supported system pagesize(s):
  PAGESIZE  AVAILABLE_PAGES  EXPECTED_PAGES  ALLOCATED_PAGES  ERROR(s)
        4K       Configured               9               9        NONE
     2048K            32800           32769           32769        NONE
```

`ALLOCATED_PAGES` của 2048K bằng `EXPECTED_PAGES` nghĩa là toàn bộ SGA nằm trong Large Pages. Nếu thấy cảnh báo về memlock hoặc phần lớn SGA nằm ở 4K, xem lại `memlock` và `vm.nr_hugepages`.

## NUMA

Server nhiều socket là NUMA (Non-Uniform Memory Access): mỗi CPU truy cập RAM gắn với socket của nó nhanh hơn RAM của socket khác.

- Xem cấu trúc bằng `numactl --hardware` và `lscpu | grep -i numa`.
- Oracle 19c mặc định **không** bật tối ưu NUMA riêng; tham số điều khiển là tham số ẩn. Không đổi tham số ẩn khi chưa có hướng dẫn của Oracle Support.
- Tránh tình trạng HugePages dồn hết vào một node: kiểm tra `/sys/devices/system/node/node*/hugepages/hugepages-2048kB/nr_hugepages`.
- Một số phiên bản RPM preinstall thêm `numa=off` vào tham số boot (cần kiểm tra bằng `cat /proc/cmdline`). Quyết định bật hay tắt NUMA nên dựa trên đo đạc, không theo thói quen.

## Swap

Theo Installation Guide 19c for Linux:

| RAM | Swap |
| --- | --- |
| 1-2 GB | 1,5 × RAM |
| 2-16 GB | Bằng RAM |
| > 16 GB | 16 GB |

Khi dùng HugePages, trừ phần HugePages khỏi RAM trước khi tính. Swap là lưới an toàn, không phải bộ nhớ dùng thường xuyên: nếu `vmstat` cho thấy `si`/`so` khác 0 liên tục thì máy đang thiếu RAM, phải giảm SGA/PGA hoặc thêm RAM. Nhiều DBA đặt `vm.swappiness` thấp (1-10) để kernel ưu tiên giữ bộ nhớ process.

## I/O

### ASM hay filesystem

| Tiêu chí | ASM | Filesystem (XFS/ext4) |
| --- | --- | --- |
| Async + direct I/O | Có sẵn | Phải bật `FILESYSTEMIO_OPTIONS` |
| Striping, mirroring | Tự trải dữ liệu đều trên disk group | Dựa vào RAID/LVM |
| Thêm/bớt đĩa online | Rebalance tự động | Thủ công |
| Yêu cầu | Cài Grid Infrastructure | Đơn giản, quen thuộc |
| RAC | Lựa chọn chuẩn | Cần cluster filesystem (ACFS, OCFS2) |

Chi tiết cài ASM xem [ASM và Grid Infrastructure](/architectures/asm-grid-infrastructure/).

### Async và direct I/O trên filesystem

`DISK_ASYNCH_IO` mặc định `TRUE`. Trên filesystem, `FILESYSTEMIO_OPTIONS` quyết định cách Oracle mở file:

| Giá trị | Ý nghĩa |
| --- | --- |
| `NONE` | Không async, không direct (đi qua page cache của OS) |
| `ASYNCH` | Chỉ async I/O |
| `DIRECTIO` | Chỉ direct I/O (bỏ qua page cache) |
| `SETALL` | Cả async và direct, khuyến nghị cho filesystem |

```sql title="Bật SETALL (tham số static, cần restart)"
ALTER SYSTEM SET filesystemio_options = SETALL SCOPE = SPFILE;
SHUTDOWN IMMEDIATE
STARTUP
```

Bỏ page cache nghĩa là OS không còn "cache hộ" nữa: trước khi bật SETALL, tăng buffer cache tương ứng, nếu không physical read sẽ tăng vọt.

### I/O scheduler

OL8 dùng multi-queue block layer; scheduler hợp lệ là `mq-deadline`, `none`, `kyber`, `bfq`. Với Oracle, dùng `mq-deadline` cho đĩa thường/SAN, `none` cho NVMe và storage array tự sắp xếp I/O.

```bash title="Xem và đặt scheduler"
cat /sys/block/sdb/queue/scheduler          # [mq-deadline] kyber bfq none
echo mq-deadline > /sys/block/sdb/queue/scheduler   # tạm thời, mất khi reboot
# Bền vững: udev rule, ví dụ trong /etc/udev/rules.d/60-oracle-schedulers.rules
# ACTION=="add|change", KERNEL=="sd*", ATTR{queue/rotational}=="1", ATTR{queue/scheduler}="mq-deadline"
```

### Multipath

Với SAN có nhiều đường (HBA, switch), dùng `device-mapper-multipath` để có failover và cân bằng tải. Trao cho ASM/filesystem thiết bị `/dev/mapper/<alias>`, không bao giờ dùng `/dev/sdX` trực tiếp (tên có thể đổi sau reboot, và mất đường là mất đĩa).

```bash title="Multipath cơ bản"
dnf install -y device-mapper-multipath
mpathconf --enable --with_multipathd y
multipath -ll        # liệt kê thiết bị, số đường active/failed
```

### Đo năng lực I/O: ORION và CALIBRATE_IO

- **ORION** (Oracle I/O Numbers, `$ORACLE_HOME/bin/orion`) mô phỏng I/O kiểu Oracle trên LUN thô **trước khi** tạo database. Chế độ ghi phá hủy dữ liệu trên LUN, chỉ chạy trên đĩa trống.
- **`DBMS_RESOURCE_MANAGER.CALIBRATE_IO`** đo từ bên trong database đang chạy. Cần quyền SYSDBA, `TIMED_STATISTICS = TRUE`, async I/O bật cho datafile; chỉ chạy một phiên mỗi lúc và nên chạy ngoài giờ vì tạo tải lớn.

```sql title="CALIBRATE_IO"
SET SERVEROUTPUT ON
DECLARE
  l_iops    PLS_INTEGER;
  l_mbps    PLS_INTEGER;
  l_latency PLS_INTEGER;
BEGIN
  DBMS_RESOURCE_MANAGER.CALIBRATE_IO(
    num_physical_disks => 8,
    max_latency        => 10,
    max_iops           => l_iops,
    max_mbps           => l_mbps,
    actual_latency     => l_latency);
  DBMS_OUTPUT.PUT_LINE('IOPS=' || l_iops || ' MBPS=' || l_mbps || ' latency=' || l_latency);
END;
/
SELECT * FROM dba_rsrc_io_calibrate;
SELECT * FROM v$io_calibration_status;
```

## Network

- **SDU** (Session Data Unit): kích thước gói Oracle Net. Mặc định 8192 byte trong 19c; tăng (ví dụ 65535) giúp truyền khối dữ liệu lớn (Data Guard redo transport, ETL, fetch nhiều dòng). Đặt `DEFAULT_SDU_SIZE` trong `sqlnet.ora` cả hai phía hoặc `(SDU=65535)` trong connect descriptor; giá trị dùng thật là giá trị nhỏ hơn giữa client và server.
- **Jumbo frames** cho RAC interconnect: MTU 9000 giảm số gói khi chuyển block qua Cache Fusion. Phải bật **đầu cuối** (card mạng, switch, mọi node); sai một chỗ sẽ gây lỗi khó chẩn đoán.
- Với nhiều interconnect, đặt `net.ipv4.conf.<interface>.rp_filter = 2` (RPM preinstall đặt cho `all` và `default`).

```bash title="Kiểm tra MTU 9000 đầu cuối"
ip link show ens224 | grep mtu
ping -M do -s 8972 -c 3 node2-priv    # 8972 + 28 byte header = 9000, không được phân mảnh
```

## Công cụ theo dõi OS

| Công cụ | Xem gì | Lệnh mẫu |
| --- | --- | --- |
| `vmstat` | Run queue (`r`), swap (`si`/`so`), CPU (`us`/`sy`/`wa`) | `vmstat 5 12` |
| `iostat` | `r/s`, `w/s`, `r_await`, `w_await`, `%util` từng đĩa | `iostat -xm 5` |
| `sar` | Lịch sử CPU, RAM, đĩa, mạng (gói `sysstat`) | `sar -u`, `sar -r`, `sar -d -p`, `sar -n DEV` |
| `top` | Process tiêu tốn CPU/RAM; phím `1` xem từng core | `top -c` |
| OSWatcher | Thu thập định kỳ `vmstat`, `iostat`, `top`, `netstat`… vào file để phân tích sau | Có trong AHF (Autonomous Health Framework); MOS Doc ID 301137.1 |
| ExaWatcher | Bản tương đương trên Exadata, chạy sẵn trên database và storage server | Chỉ có trên Exadata |

Khi điều tra sự cố, số liệu OS của **đúng thời điểm** quan trọng hơn mọi thứ: nên chạy OSWatcher thường trực (khoảng 30 giây một lần, giữ vài ngày) để đối chiếu với AWR/ASH.

## Checklist

| Hạng mục | Kiểm tra | Lệnh |
| --- | --- | --- |
| RPM preinstall | Đã cài, log không lỗi | `rpm -q oracle-database-preinstall-19c` |
| Kernel parameter | Bằng hoặc cao hơn mức tối thiểu | `sysctl -a \| grep -E 'shm\|sem\|file-max\|aio'` |
| Limits | Process thật có limit đúng | `cat /proc/<pid_pmon>/limits` |
| HugePages | Total đủ, Free gần 0 sau startup | `grep -i huge /proc/meminfo` |
| THP | `never` | `cat /sys/kernel/mm/transparent_hugepage/enabled` |
| Alert log | SGA 100% trong Large Pages | Tìm "Supported system pagesize" |
| Swap | Đúng cỡ, không swap thường xuyên | `free -g`, `vmstat 5` |
| I/O | SETALL (filesystem) hoặc ASM; scheduler đúng | `SHOW PARAMETER filesystemio`, `cat .../queue/scheduler` |
| Multipath | Mọi đường active | `multipath -ll` |
| Network | MTU interconnect thống nhất; SDU khớp | `ping -M do -s 8972` |
| Theo dõi | OSWatcher đang chạy | `ps -ef \| grep -i osw` |

## Lỗi thường gặp

- **Dùng AMM rồi thắc mắc vì sao HugePages_Free = HugePages_Total**: AMM không dùng HugePages. Chuyển sang ASMM.
- **Đặt HugePages nhỏ hơn SGA** với `USE_LARGE_PAGES = TRUE`: phần thiếu chạy bằng page 4 KB một cách âm thầm; với `ONLY` thì instance báo lỗi cấp phát bộ nhớ và không lên.
- **Quên `memlock`**: alert log cảnh báo memlock và SGA không khóa được vào HugePages.
- **HugePages đặt quá lớn**: bộ nhớ bị giữ lại không ai dùng, OS thiếu RAM và bắt đầu swap.
- **Để THP bật** trên OL8: latency thất thường, `khugepaged` ăn CPU.
- **Gán ASM disk bằng `/dev/sdX`**: đổi tên thiết bị sau reboot làm mất disk group.
- **Bật `SETALL` mà không tăng buffer cache**: physical read tăng mạnh sau khi restart.
- **Jumbo frames chỉ bật trên server, quên switch**: Cache Fusion lỗi chập chờn, node bị evict.
- **Tin `ulimit` trong shell** trong khi database khởi động qua Clusterware với limit khác.
- **Chạy ORION chế độ ghi trên LUN đã có dữ liệu**: mất dữ liệu.

## Tài liệu tham khảo

- Database Installation Guide 19c for Linux (yêu cầu OS, kernel parameter, limits, swap): docs.oracle.com/en/database/oracle/oracle-database/19/ladbi/
- Database Performance Tuning Guide 19c, phần I/O và bộ nhớ: docs.oracle.com/en/database/oracle/oracle-database/19/tgdba/
- Database Administrator's Reference 19c for Linux and UNIX (HugePages, I/O): docs.oracle.com/en/database/oracle/oracle-database/19/unxar/
- Net Services Reference 19c (`DEFAULT_SDU_SIZE`): docs.oracle.com/en/database/oracle/oracle-database/19/netrf/
- Liên quan: [Bộ nhớ và tham số khởi tạo](/tuning/tham-so-bo-nho/), [ASM và Grid Infrastructure](/architectures/asm-grid-infrastructure/), [SQL tuning](/tuning/sql-tuning/)
