"""Merge parsed question files for one exam, dedupe across sources, tag topics.

Usage: python3 -I merge.py <out.json> <in1.json> [<in2.json> ...]
Earlier inputs win as the canonical text (put the source with explanations first).
"""
import json, os, re, sys
from difflib import SequenceMatcher

TOPICS = [
    ('multitenant', r'\bPDB|CDB|pluggable|container database|application container|CON_ID'),
    ('backup-recovery', r'RMAN|backup|restore|recover|flashback database|archivelog|fast recovery area|FRA\b|incarnation|block media|duplicate'),
    ('flashback', r'flashback (table|query|drop|version|transaction)|recycle ?bin|undo_retention'),
    ('undo', r'\bundo\b'),
    ('performance', r'AWR|ADDM|ASH\b|wait event|statistics|optimizer|SQL tuning|SQL plan|execution plan|advisor|In-Memory|memory_target|SGA_TARGET|PGA|buffer cache|shared pool|result cache'),
    ('install-upgrade', r'install|upgrade|patch|gold image|DBCA|OUI|response file|Rapid Home|AutoUpgrade|Database Upgrade Assistant|preupgrade|Oracle Restart'),
    ('asm-storage', r'\bASM\b|Grid Infrastructure|disk group'),
    ('network', r'listener|tnsnames|Oracle Net|shared server|dispatcher|EZCONNECT|Easy Connect|naming method|connect descriptor|service name'),
    ('security', r'privilege|\brole\b|GRANT|REVOKE|profile|password|authenticat|least privilege|SYSDBA|SYSOPER|SYSBACKUP'),
    ('audit', r'audit'),
    ('data-movement', r'Data Pump|expdp|impdp|SQL\*Loader|external table|transportable|ORACLE_LOADER|ORACLE_DATAPUMP'),
    ('scheduler-resource', r'Scheduler|DBMS_SCHEDULER|Resource Manager|consumer group|resource plan'),
    ('storage-space', r'tablespace|data ?file|segment|extent|\bblock\b|OMF|Oracle Managed Files|shrink|compression|resumable|row chaining|bigfile|temporary'),
    ('instance', r'startup|shutdown|SPFILE|PFILE|parameter file|alert log|instance|background process|NOMOUNT|MOUNT|control ?file|redo log|ADR|diagnostic|dynamic performance view|V\$|data dictionary'),
    ('locks-concurrency', r'\block|deadlock|enqueue|concurren'),
    ('sql', r'SELECT|INSERT|UPDATE|DELETE|MERGE|JOIN|subquer|GROUP BY|ORDER BY|function|NULL|view|sequence|index|constraint|SET operator|UNION|INTERSECT|MINUS|TRUNCATE|COMMIT|ROLLBACK|savepoint|data type|DATE|TO_CHAR|NVL'),
]


def norm(s):
    return re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()


def sig(q):
    return norm(q['stem'])[:400] + ' || ' + ' | '.join(norm(o['text']) for o in q['options'])


def topic(q):
    text = q['stem'] + ' ' + ' '.join(o['text'] for o in q['options'])
    for name, pat in TOPICS:
        if re.search(pat, q['stem'], re.I):
            return name
    for name, pat in TOPICS:
        if re.search(pat, text, re.I):
            return name
    return 'general'


def absorb(hit, q):
    """Fold duplicate q into hit: union sources, map/compare answers, fill gaps."""
    hit['sources'] += q['sources']
    # map answer letters via option text when option order differs
    other = {o['key']: norm(o['text']) for o in q['options']}
    mine = {norm(o['text']): o['key'] for o in hit['options']}
    mapped = sorted(mine.get(other.get(k, ''), '?') for k in q['answer'])
    if q['answer'] and hit['answer'] and mapped != hit['answer'] and '?' not in mapped:
        hit.setdefault('altAnswers', []).append({'source': q['sources'][0]['source'], 'answer': mapped})
        if 'answer-conflict' not in hit['flags']:
            hit['flags'].append('answer-conflict')
    if not hit['answer'] and q['answer'] and '?' not in mapped:
        hit['answer'] = mapped; hit['flags'] = [f for f in hit['flags'] if f != 'no-answer']
    for alt in q.get('altAnswers', []):  # q's own conflicts, re-keyed to hit's options
        m = sorted(mine.get(other.get(k, ''), '?') for k in alt['answer'])
        if '?' not in m and m != hit['answer'] and {'source': alt['source'], 'answer': m} not in hit.get('altAnswers', []):
            hit.setdefault('altAnswers', []).append({'source': alt['source'], 'answer': m})
            if 'answer-conflict' not in hit['flags']:
                hit['flags'].append('answer-conflict')
    if not hit['explanation'] and q['explanation']:
        hit['explanation'] = q['explanation']


def answers_agree(a, b):
    """True if b's answer, re-keyed to a's options by option text, equals a's."""
    other = {o['key']: norm(o['text']) for o in b['options']}
    mine = {norm(o['text']): o['key'] for o in a['options']}
    mapped = sorted(mine.get(other.get(k, ''), '?') for k in b['answer'])
    return bool(a['answer']) and bool(b['answer']) and '?' not in mapped and mapped == sorted(a['answer'])


def same_question(a, b):
    # Same question = identical stem and the same set of options, compared
    # order-insensitively so a reordered option list still matches. The option
    # set may differ by a tiny transcription slip (e.g. a one-letter typo): allow
    # that only when the counts match, the sorted option texts are otherwise
    # near-identical, AND the answers still agree once re-keyed by option text.
    # The answer check keeps genuinely different look-alikes (same stem/options
    # but a different correct answer) apart.
    if norm(a['stem']) != norm(b['stem']):
        return False
    oa = sorted(norm(o['text']) for o in a['options'])
    ob = sorted(norm(o['text']) for o in b['options'])
    if oa == ob:
        return True
    return len(oa) == len(ob) and \
        SequenceMatcher(None, ' | '.join(oa), ' | '.join(ob)).ratio() > 0.95 and \
        answers_agree(a, b)


def unique_ids(merged):
    """Ids hash a truncated key, so distinct entries can collide. Merge true duplicates,
    suffix the rest deterministically (-2, -3, ...); non-colliding ids stay unchanged."""
    out, by_id = [], {}
    for q in merged:
        twin = next((m for m in by_id.get(q['id'], []) if same_question(m, q)), None)
        if twin:
            absorb(twin, q)
            continue
        group = by_id.setdefault(q['id'], [])
        if group:
            base, n = q['id'], len(group) + 1
            while f'{base}-{n}' in by_id:
                n += 1
            q['id'] = f'{base}-{n}'
            by_id[q['id']] = []
        group.append(q)
        out.append(q)
    return out


OVERRIDE_KEYS = ('answer', 'note', 'noteBy', 'reviewed', 'topic')


NOTES_DIR = os.environ.get('NOTES_DIR', '/mnt/project-files/Project/question-banks/notes')


def override_files(exam):
    """overrides/<exam>.json (in git) then $NOTES_DIR/<exam>.*.json (AI notes, kept out of git)."""
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'overrides', exam + '.json')
    files = [here] if os.path.exists(here) else []
    if os.path.isdir(NOTES_DIR):
        files += sorted(os.path.join(NOTES_DIR, f) for f in os.listdir(NOTES_DIR)
                        if f.startswith(exam + '.') and f.endswith('.json'))
    return files


def apply_overrides(merged, exam):
    """Apply override/notes files (see overrides/README.md); later files win per field."""
    by_id = {q['id']: q for q in merged}
    for path in override_files(exam):
        for qid, ov in json.load(open(path, encoding='utf-8')).items():
            q = by_id.get(qid)
            if q is None:
                print('WARN override: unknown id', qid, 'in', path); continue
            for k in OVERRIDE_KEYS:
                if k in ov:
                    q[k] = ov[k]
        print('overrides applied from', path)


def main(out, *inputs):
    merged = []
    for path in inputs:
        for q in json.load(open(path, encoding='utf-8')):
            s = sig(q)
            hit = None
            for m in merged:
                if abs(len(m['_sig']) - len(s)) < 0.35 * max(len(s), 1) and SequenceMatcher(None, m['_sig'], s).quick_ratio() > 0.85 \
                        and SequenceMatcher(None, m['_sig'], s).ratio() > 0.85:
                    hit = m; break
            if hit:
                absorb(hit, q)
            else:
                q['_sig'] = s
                merged.append(q)
    merged = unique_ids(merged)
    for q in merged:
        q.pop('_sig')
        q['topic'] = topic(q)
    if merged:
        apply_overrides(merged, merged[0]['exam'])
    json.dump(merged, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    from collections import Counter
    print(out, 'total', len(merged), 'dupes-merged', sum(len(q['sources']) - 1 for q in merged),
          dict(Counter(f for q in merged for f in q['flags'])), dict(Counter(q['topic'] for q in merged)))


if __name__ == '__main__':
    main(*sys.argv[1:])
