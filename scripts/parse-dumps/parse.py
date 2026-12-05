"""Parse Oracle exam question-bank text files (from pdftotext/soffice) into JSON.

Usage: python3 -I parse.py <exam> <source_id> <text_file> [<text_file> ...] > out.json
"""
import json, re, sys, hashlib

NOISE = [
    re.compile(r'^\s*IT Certification Guaranteed, The Easy Way!\s*$'),
    re.compile(r'^\s*\d{1,4}\s*$'),               # page numbers
    re.compile(r'^\s*Latest 2022 Version\s*$'),
    re.compile(r'Want any exam dump', re.I),
    re.compile(r'^\s*\f'),
    re.compile(r'vceoreteconvert|actualtests\.com|Pass Any Exam', re.I),
    re.compile(r'^\s*[0-9A-F]{32}\s*$'),
    re.compile(r'^\s*Hide Solution|^\s*Section:\s*\(none\)', re.I),
    re.compile(r'^\s*Oracle 1z0-\d+( Exam)?\s*$', re.I),
    re.compile(r'^\s*Topic \d+, ', re.I),
]
Q_START = re.compile(r'^\s*(?:NO\.|Q|QUESTION\s+|NEW QUESTION\s+)?(\d{1,4})\s*[\.:)]?\s+(?=\S)(.*)$')
Q_START_STRICT = re.compile(r'^\s*(?:NO\.|Q|QUESTION\s+NO:\s*|QUESTION\s+|NEW QUESTION\s+|Question\s+#)(\d{1,4})\s*(?:Topic\s*\d+)?\s*[\.:)]?\s*(.*)$')
OPT = re.compile(r'^\s*(?:-\s+)?\(?([A-H])\s*[\)\.]\)?\.?(?:\s+(.*))?$')
ANS = re.compile(r'^\s*(?:Correct\s+)?(?:Answers?|Anwer|Ans)\s*[:\.]?\s*([A-H](?:[\s,;&and]*[A-H])*)\s*$', re.I)
EXPL = re.compile(r'^\s*(Explanation(?:/Reference)?|References?)\s*:?\s*(.*)$', re.I)
CHOOSE = re.compile(r'choose\s+(one|two|three|four|five|1|2|3|4|5)', re.I)
WORDNUM = {'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5}
WHICH_N = re.compile(r'\bwhich\s+(two|three|four|five)\b', re.I)


def clean_lines(text):
    out = []
    for ln in text.replace('\r', '').split('\n'):
        ln = re.sub('[\ue000-\uf8ff\u2022\u00a0\ufffd\t]', ' ', ln).rstrip()
        if any(p.search(ln) for p in NOISE):
            continue
        out.append(ln)
    return out


def parse(text, strict):
    qre = Q_START_STRICT if strict else Q_START
    qs, cur, mode = [], None, None
    for ln in clean_lines(text):
        m = qre.match(ln)
        if m and (cur is None or mode in ('expl', 'ans') or (mode == 'opt' and not strict and not OPT.match(ln))):
            num = int(m.group(1))
            if cur is None or strict or num == cur['num'] + 1 or mode in ('expl', 'ans'):
                cur = {'num': num, 'stem': [m.group(2)], 'options': [], 'answer': None, 'expl': []}
                qs.append(cur); mode = 'stem'; continue
        if cur is None:
            continue
        a = ANS.match(ln)
        if a and mode in ('stem', 'opt'):
            cur['answer'] = sorted(set(re.findall(r'[A-H]', a.group(1).upper()))); mode = 'ans'; continue
        e = EXPL.match(ln)
        if e and mode in ('ans', 'opt'):
            mode = 'expl'; cur['expl'].append(e.group(2)); continue
        o = OPT.match(ln)
        if o and mode in ('stem', 'opt'):
            cur['options'].append([o.group(1), o.group(2) or '']); mode = 'opt'; continue
        if not ln.strip():
            continue
        if mode == 'stem':
            cur['stem'].append(ln.strip())
        elif mode == 'opt' and cur['options']:
            cur['options'][-1][1] += ' ' + ln.strip()
        elif mode in ('expl', 'ans'):
            mode = 'expl'; cur['expl'].append(ln.strip())
    return qs


def norm(s):
    return re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()


def finalize(q, exam, source):
    stem = '\n'.join(s for s in q['stem'] if s).strip()
    opts = [{'key': k, 'text': re.sub(r'\s+', ' ', t).strip()} for k, t in q['options']]
    flags = []
    m = CHOOSE.search(stem) or WHICH_N.search(stem)
    expected = None
    if m:
        w = m.group(1).lower()
        expected = WORDNUM.get(w) or int(w)
    ans = q['answer'] or []
    if not ans:
        flags.append('no-answer')
    if expected and ans and len(ans) != expected:
        flags.append('answer-count-mismatch')
    keys = {o['key'] for o in opts}
    if ans and not set(ans) <= keys:
        flags.append('answer-not-in-options')
    if len(opts) < 2:
        flags.append('few-options')
    if re.search(r'\b(examine|exhibit|output|description of the)\b', stem, re.I) and len(stem) < 160:
        flags.append('possible-missing-exhibit')
    key = norm(stem)[:220] + '|' + '|'.join(sorted(norm(o['text'])[:60] for o in opts))
    return {
        'id': f"{exam}-{hashlib.sha1(key.encode()).hexdigest()[:10]}",
        'exam': exam,
        'sources': [{'source': source, 'num': q['num']}],
        'stem': stem,
        'options': opts,
        'answer': ans,
        'multi': len(ans) > 1 or (expected or 1) > 1,
        'explanation': '\n'.join(q['expl']).strip(),
        'flags': flags,
        'topic': None,
    }


if __name__ == '__main__':
    exam, source, *files = sys.argv[1:]
    strict = source.endswith('!')
    source = source.rstrip('!')
    out = []
    for f in files:
        with open(f, encoding='utf-8', errors='replace') as fh:
            out += [finalize(q, exam, source) for q in parse(fh.read(), strict)]
    json.dump(out, sys.stdout, ensure_ascii=False, indent=1)
