import { useEffect, useRef, useState } from 'react';
import { loadProgress, saveProgress, toggleItem, isItemDone } from './quiz-logic';
import { pushProgress, syncProgress } from './sync';

const NOTES_KEY = 'oracle-lesson-notes-v1';

function loadNote(slug: string): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    return (JSON.parse(localStorage.getItem(NOTES_KEY) || '{}')[slug] as string) || '';
  } catch {
    return '';
  }
}
function saveNote(slug: string, text: string) {
  if (typeof localStorage === 'undefined') return;
  let all: Record<string, string> = {};
  try {
    all = JSON.parse(localStorage.getItem(NOTES_KEY) || '{}');
  } catch {
    all = {};
  }
  if (text.trim()) all[slug] = text;
  else delete all[slug];
  localStorage.setItem(NOTES_KEY, JSON.stringify(all));
}

type Props = { slug: string; description?: string };
type TabId = 'ov' | 'nt';
const TABS: { id: TabId; label: string }[] = [
  { id: 'ov', label: 'Tổng quan' },
  { id: 'nt', label: 'Ghi chú' },
];

export default function LessonFooter({ slug, description }: Props) {
  const [done, setDone] = useState(false);
  const [tab, setTab] = useState<TabId>('ov');
  const [note, setNote] = useState('');
  const [noteStatus, setNoteStatus] = useState('');
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setDone(isItemDone(loadProgress(), slug));
    setNote(loadNote(slug));
    syncProgress().then((r) => setDone(isItemDone(r.progress, slug)));
  }, [slug]);

  function toggleDone() {
    const np = toggleItem(loadProgress(), slug);
    saveProgress(np);
    pushProgress(np, 1000);
    const d = isItemDone(np, slug);
    setDone(d);
    window.dispatchEvent(new CustomEvent('oracle-items-changed'));
  }

  function onSaveNote() {
    saveNote(slug, note);
    setNoteStatus('Đã lưu ghi chú.');
    window.setTimeout(() => setNoteStatus(''), 2500);
  }

  function onTabKey(e: React.KeyboardEvent, i: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = e.key === 'ArrowRight' ? (i + 1) % TABS.length : (i - 1 + TABS.length) % TABS.length;
    const id = TABS[next].id;
    setTab(id);
    tabRefs.current[id]?.focus();
  }

  return (
    <div className="lesson-footer">
      <div className="lesson-actions">
        <button type="button" className="mark-done" aria-pressed={done} onClick={toggleDone}>
          <span className="ic" aria-hidden="true" />
          <span>{done ? 'Đã hoàn thành' : 'Đánh dấu hoàn thành'}</span>
        </button>
      </div>

      <div className="tabs-area">
        <div className="tablist" role="tablist" aria-label="Thông tin bài học">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              className="tab"
              role="tab"
              id={`lf-tab-${t.id}`}
              aria-controls={`lf-panel-${t.id}`}
              aria-selected={tab === t.id}
              tabIndex={tab === t.id ? 0 : -1}
              ref={(el) => { tabRefs.current[t.id] = el; }}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="tabpanel" role="tabpanel" id="lf-panel-ov" aria-labelledby="lf-tab-ov" hidden={tab !== 'ov'}>
          {description
            ? <p>{description}</p>
            : <p className="status">Mục tiêu và tóm tắt của bài này.</p>}
          <p className="status" style={{ fontSize: '.8125rem' }}>
            Mẹo: đánh dấu hoàn thành khi bạn đã nắm bài; tiến độ hiện ở danh sách nội dung bên trái.
          </p>
        </div>

        <div className="tabpanel notes" role="tabpanel" id="lf-panel-nt" aria-labelledby="lf-tab-nt" hidden={tab !== 'nt'}>
          <label htmlFor="lf-note" className="sr-only">Ghi chú cho bài này</label>
          <textarea
            id="lf-note"
            value={note}
            placeholder="Ghi chú riêng cho bài này (lưu trên trình duyệt của bạn)…"
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="row">
            <button type="button" className="save" onClick={onSaveNote}>Lưu ghi chú</button>
            <span className="status" role="status" aria-live="polite">{noteStatus}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
