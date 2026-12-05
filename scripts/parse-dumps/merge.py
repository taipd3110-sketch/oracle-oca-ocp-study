"""Merge parsed question files for one exam, dedupe across sources, tag topics.

Usage: python3 -I merge.py <out.json> <in1.json> [<in2.json> ...]
Earlier inputs win as the canonical text (put the source with explanations first).
"""
import json, re, sys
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
                if not hit['explanation'] and q['explanation']:
                    hit['explanation'] = q['explanation']
            else:
                q['_sig'] = s
                merged.append(q)
    for q in merged:
        q.pop('_sig')
        q['topic'] = topic(q)
    json.dump(merged, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    from collections import Counter
    print(out, 'total', len(merged), 'dupes-merged', sum(len(q['sources']) - 1 for q in merged),
          dict(Counter(f for q in merged for f in q['flags'])), dict(Counter(q['topic'] for q in merged)))


if __name__ == '__main__':
    main(*sys.argv[1:])
