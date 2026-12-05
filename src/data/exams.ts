// Exam settings. Numbers are for practice only: verify on Oracle's official exam page before your exam.
export const EXAMS = {
  '1z0-082': { title: 'Oracle Database Administration I (1Z0-082)', track: '19c', questions: 72, minutes: 90, passPct: 60 },
  '1z0-083': { title: 'Oracle Database Administration II (1Z0-083)', track: '19c', questions: 68, minutes: 120, passPct: 57 },
  '1z0-071': { title: 'Oracle Database SQL (1Z0-071)', track: 'SQL', questions: 78, minutes: 120, passPct: 63 },
  '1z0-062': { title: 'Oracle Database 12c: Installation and Administration (1Z0-062)', track: '12c', questions: 67, minutes: 120, passPct: 64 },
  '1z0-061': { title: 'Oracle Database 12c: SQL Fundamentals (1Z0-061)', track: '12c', questions: 75, minutes: 120, passPct: 65 },
  '1z0-053': { title: 'Oracle Database 11g: Administration II (1Z0-053)', track: '11g', questions: 70, minutes: 120, passPct: 66 },
} as const;
export type ExamCode = keyof typeof EXAMS;

export const TOPIC_LABELS: Record<string, string> = {
  'instance': 'Instance & kiến trúc',
  'network': 'Oracle Net',
  'security': 'User & bảo mật',
  'audit': 'Audit',
  'storage-space': 'Storage & không gian',
  'undo': 'Undo',
  'flashback': 'Flashback',
  'locks-concurrency': 'Lock & concurrency',
  'data-movement': 'Data Pump / SQL*Loader',
  'sql': 'SQL',
  'backup-recovery': 'Backup & Recovery',
  'multitenant': 'Multitenant (CDB/PDB)',
  'performance': 'Performance & tuning',
  'install-upgrade': 'Cài đặt & nâng cấp',
  'asm-storage': 'ASM / Grid',
  'scheduler-resource': 'Scheduler & Resource Manager',
  'general': 'Khác',
};
