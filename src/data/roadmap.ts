// 30-day roadmap. No calendar dates: the learner moves at their own pace.
export interface Day { day: number; title: string; focus: string; lessons: string[]; labs: string[]; practice?: { exam: string; topic?: string; mode?: string } }

const L = (s: string) => `/lessons/${s}/`;
const LAB = (s: string) => `/labs/${s}/`;

/** TodayCard state derived from completed days. `finished` is true once every day is done. */
export interface RoadmapStatus { finished: boolean; next?: Day; count: number; total: number; pct: number }

export function roadmapStatus(done: Record<string, true>, roadmap: Day[] = ROADMAP): RoadmapStatus {
  const next = roadmap.find(d => !done[String(d.day)]);
  const count = roadmap.filter(d => done[String(d.day)]).length;
  const total = roadmap.length;
  const pct = total ? Math.round((count / total) * 100) : 0;
  return { finished: !next && total > 0, next, count, total, pct };
}

export const ROADMAP: Day[] = [
  { day: 1, title: 'Kiến trúc Oracle Database', focus: 'Instance, SGA/PGA, background process, file vật lý, CDB/PDB', lessons: [L('oca/01-kien-truc')], labs: [LAB('lab-02-kien-truc')], practice: { exam: '1z0-082', topic: 'instance' } },
  { day: 2, title: 'Công cụ quản trị', focus: 'SQL*Plus, SQL Developer, EM Express, DBCA, data dictionary và dynamic views', lessons: [L('oca/02-cong-cu-quan-tri')], labs: [LAB('lab-03-cong-cu')], practice: { exam: '1z0-082', topic: 'instance' } },
  { day: 3, title: 'Quản lý instance', focus: 'Startup/shutdown, pfile/spfile, tham số, alert log, ADR', lessons: [L('oca/03-quan-ly-instance')], labs: [LAB('lab-04-instance')], practice: { exam: '1z0-082', topic: 'instance' } },
  { day: 4, title: 'Oracle Net Services', focus: 'Listener, tnsnames, service, Easy Connect, shared server, DB link', lessons: [L('oca/04-oracle-net')], labs: [LAB('lab-05-network')], practice: { exam: '1z0-082', topic: 'network' } },
  { day: 5, title: 'User và bảo mật', focus: 'User, privilege, role, profile, xác thực, least privilege', lessons: [L('oca/05-user-bao-mat')], labs: [LAB('lab-06-security')], practice: { exam: '1z0-082', topic: 'security' } },
  { day: 6, title: 'Cấu trúc lưu trữ', focus: 'Tablespace, datafile, OMF, segment, extent, block', lessons: [L('oca/06-storage')], labs: [LAB('lab-07-storage')], practice: { exam: '1z0-082', topic: 'storage-space' } },
  { day: 7, title: 'Quản lý không gian', focus: 'Segment Advisor, shrink, nén, resumable, deferred segment, cảnh báo', lessons: [L('oca/07-quan-ly-khong-gian')], labs: [LAB('lab-08-space')], practice: { exam: '1z0-082', topic: 'storage-space' } },
  { day: 8, title: 'Undo', focus: 'Undo segment, read consistency, undo retention, temporary undo', lessons: [L('oca/08-undo')], labs: [LAB('lab-09-undo')], practice: { exam: '1z0-082', topic: 'undo' } },
  { day: 9, title: 'Concurrency và lock', focus: 'Lock DML/DDL, enqueue, deadlock, giải quyết blocking session', lessons: [L('oca/09-concurrency-lock')], labs: [LAB('lab-10-lock')], practice: { exam: '1z0-082', topic: 'locks-concurrency' } },
  { day: 10, title: 'Audit', focus: 'Unified auditing, audit policy, AUDIT_ADMIN/AUDIT_VIEWER', lessons: [L('oca/10-audit')], labs: [LAB('lab-11-audit')], practice: { exam: '1z0-082', topic: 'audit' } },
  { day: 11, title: 'Di chuyển dữ liệu', focus: 'Data Pump, SQL*Loader, external table', lessons: [L('oca/11-data-movement')], labs: [LAB('lab-16-data-movement')], practice: { exam: '1z0-082', topic: 'data-movement' } },
  { day: 12, title: 'SQL cho DBA', focus: 'SELECT, JOIN, hàm, subquery, set operator, DML/DDL, transaction', lessons: [L('oca/12-sql-co-ban')], labs: [], practice: { exam: '1z0-082', topic: 'sql' } },
  { day: 13, title: 'Thi mô phỏng 1Z0-082', focus: 'Làm 2 đề mô phỏng, ghi lại chủ đề yếu', lessons: [], labs: [], practice: { exam: '1z0-082', mode: 'exam' } },
  { day: 14, title: 'Ôn câu sai và thi 1Z0-082', focus: 'Ôn lại câu sai, đọc lại bài học chủ đề yếu, đi thi', lessons: [], labs: [], practice: { exam: '1z0-082', mode: 'wrong' } },
  { day: 15, title: 'Khái niệm Backup & Recovery', focus: 'Loại lỗi, instance recovery, checkpoint, redo, archivelog', lessons: [L('ocp/01-backup-recovery-khai-niem')], labs: [LAB('lab-12-br-concepts')], practice: { exam: '1z0-083', topic: 'backup-recovery' } },
  { day: 16, title: 'Cấu hình RMAN và FRA', focus: 'Archivelog mode, FRA, CONFIGURE, retention policy, catalog', lessons: [L('ocp/02-cau-hinh-rman')], labs: [LAB('lab-13-br-config')], practice: { exam: '1z0-083', topic: 'backup-recovery' } },
  { day: 17, title: 'Thực hiện backup', focus: 'Backup set, image copy, incremental, block change tracking, nén, mã hóa', lessons: [L('ocp/03-thuc-hien-backup')], labs: [LAB('lab-14-backup')], practice: { exam: '1z0-083', topic: 'backup-recovery' } },
  { day: 18, title: 'Backup nâng cao', focus: 'Multisection, duplexed, archival backup, validate, report/list', lessons: [L('ocp/03-thuc-hien-backup')], labs: [LAB('lab-14-backup')], practice: { exam: '1z0-083', topic: 'backup-recovery' } },
  { day: 19, title: 'Recovery', focus: 'Mất datafile, controlfile, redo; complete/incomplete recovery, DRA', lessons: [L('ocp/04-recovery')], labs: [LAB('lab-15-recovery')], practice: { exam: '1z0-083', topic: 'backup-recovery' } },
  { day: 20, title: 'Flashback', focus: 'Flashback Query/Version/Table/Drop/Database, restore point', lessons: [L('ocp/05-flashback')], labs: [LAB('lab-15-recovery')], practice: { exam: '1z0-083', topic: 'flashback' } },
  { day: 21, title: 'Multitenant', focus: 'CDB/PDB, tạo/clone/plug/unplug, application container, backup PDB', lessons: [L('ocp/06-multitenant')], labs: [LAB('lab-pdb')], practice: { exam: '1z0-083', topic: 'multitenant' } },
  { day: 22, title: 'Performance và bộ nhớ', focus: 'AWR, ADDM, ASH, wait event, AMM/ASMM, maintenance task', lessons: [L('ocp/07-performance-awr')], labs: [LAB('lab-17-maintenance'), LAB('lab-18-performance')], practice: { exam: '1z0-083', topic: 'performance' } },
  { day: 23, title: 'SQL tuning', focus: 'Execution plan, optimizer statistics, SQL Tuning Advisor, SPM', lessons: [L('ocp/08-sql-tuning')], labs: [LAB('lab-19-sql-tuning')], practice: { exam: '1z0-083', topic: 'performance' } },
  { day: 24, title: 'Resource Manager và Scheduler', focus: 'Consumer group, resource plan, job, program, schedule, window', lessons: [L('ocp/09-resource-manager-scheduler')], labs: [LAB('lab-20-resource-manager'), LAB('lab-21-scheduler')], practice: { exam: '1z0-083', topic: 'scheduler-resource' } },
  { day: 25, title: 'Cài đặt, nâng cấp, patch', focus: 'Gold image, silent install, AutoUpgrade, DBCA, Oracle Restart', lessons: [L('ocp/10-cai-dat-nang-cap')], labs: [], practice: { exam: '1z0-083', topic: 'install-upgrade' } },
  { day: 26, title: 'Data Guard, RAC, ASM tổng quan', focus: 'Kiến trúc HA của Oracle để trả lời câu hỏi tổng quan', lessons: [L('ocp/11-data-guard-rac-tong-quan')], labs: [], practice: { exam: '1z0-083', topic: 'asm-storage' } },
  { day: 27, title: 'Thi mô phỏng 1Z0-083 (1)', focus: 'Đề mô phỏng thứ nhất, ghi lại chủ đề yếu', lessons: [], labs: [], practice: { exam: '1z0-083', mode: 'exam' } },
  { day: 28, title: 'Thi mô phỏng 1Z0-083 (2)', focus: 'Đề mô phỏng thứ hai, so sánh tiến bộ', lessons: [], labs: [], practice: { exam: '1z0-083', mode: 'exam' } },
  { day: 29, title: 'Ôn câu sai và sổ tay lệnh', focus: 'Ôn câu sai, đọc lại sổ tay RMAN và Multitenant', lessons: [], labs: [], practice: { exam: '1z0-083', mode: 'wrong' } },
  { day: 30, title: 'Thi 1Z0-083', focus: 'Ngủ đủ, đọc kỹ đề, chú ý câu "Choose two/three"', lessons: [], labs: [] },
];
