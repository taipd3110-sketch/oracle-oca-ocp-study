"""Parse Oracle exam question-bank text files (from pdftotext/soffice) into JSON.

Usage: python3 -I parse.py <exam> <source_id> <text_file> [<text_file> ...] > out.json
"""
import json, re, sys, hashlib

NOISE = [
    re.compile(r'^\s*IT Certification Guaranteed, The Easy Way!\s*$'),
    re.compile(r'^\s*\d{1,4}\s*$'),               # page numbers
    re.compile(r'^\s*Latest 2022 Version\s*$'),
    re.compile(r'Want any exam dump', re.I),
    re.compile(r'vceoreteconvert|actualtests\.com|Pass Any Exam', re.I),
    re.compile(r'^\s*[0-9A-F]{32}\s*$'),
    re.compile(r'^\s*Hide Solution|^\s*Section:\s*\(none\)', re.I),
    re.compile(r'^\s*Oracle 1z0-\d+( Exam)?\s*$', re.I),
    re.compile(r'^\s*Topic \d+, ', re.I),
]
Q_START = re.compile(r'^\s*(?:NO\.|Q|QUESTION\s+|NEW QUESTION\s+)?(\d{1,4})\s*[\.:)]?\s+(?=\S)(.*)$')
Q_START_STRICT = re.compile(r'^\s*(?:NO\.|Q\.?|QUESTION\s+NO:\s*|QUESTION\s+|NEW QUESTION\s+|Question\s+#)(\d{1,4})\s*(?:Topic\s*\d+)?\s*[\.:)]?\s*(.*)$')
OPT = re.compile(r'^\s*(?:-\s+)?\(?([A-H])\s*[\)\.]\)?\.?(?:\s+(.*))?$')
ANS = re.compile(r'^\s*(?:Correct\s+)?(?:Answers?|Anwer|Ans)\s*[:\.]?\s*([A-H](?:[\s,;&and]*[A-H])*)\s*$', re.I)
EXPL = re.compile(r'^\s*(Explanation(?:/Reference)?|References?)\s*:?\s*(.*)$', re.I)
CHOOSE = re.compile(r'choose\s+(one|two|three|four|five|1|2|3|4|5)', re.I)
WORDNUM = {'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5}
WHICH_N = re.compile(r'\bwhich\s+(two|three|four|five)\b', re.I)

# Some source PDFs (e.g. 1Z0-082 V13.25) lost the line breaks inside SQL, so pdftotext
# yields "DUE_AMOUNTFROM customersWHERE ...". Re-split those glued clause keywords.
GLUE_NL = [
    (re.compile(r'(?<=[a-z0-9"\'&])(?=(?:FROM|WHERE|GROUP BY|ORDER BY|HAVING|USING)\b)'), '\n'),
    (re.compile(r'\b([A-Za-z]\w*_\w*?)(?=(?:FROM|WHERE)\b)'), r'\1\n'),   # DUE_AMOUNTFROM
    (re.compile(r'\bNULL(?=(?:AND|OR)\b)'), 'NULL\n'),                       # NULLAND
    (re.compile(r'\)(?=(?:FROM|WHERE|AND|OR)\b)'), ') '),                     # ')FROM DUAL'
]
SQL_KW = (r'SELECT|FROM|WHERE|AND|OR|GROUP BY|ORDER BY|HAVING|JOIN|INNER|LEFT|RIGHT|FULL|CROSS|NATURAL|ON|USING|'
          r'UNION|INTERSECT|MINUS|INSERT|INTO|VALUES|UPDATE|SET|DELETE|MERGE|WHEN|THEN|ELSE|END|CASE|CREATE|ALTER|'
          r'DROP|TRUNCATE|GRANT|REVOKE|COMMIT|ROLLBACK|SAVEPOINT|CONNECT BY|START WITH|FETCH|OFFSET|WITH|BEGIN|'
          r'DECLARE|EXEC|EXECUTE|STARTUP|SHUTDOWN|BACKUP|RESTORE|RECOVER|RUN|CONFIGURE|ALLOCATE|SQL>|RMAN>|DGMGRL>')
KW_START = re.compile(r'^(?:\)|' + SQL_KW + r')(?=\W|$)')


def deglue(ln):
    for pat, rep in GLUE_NL:
        ln = pat.sub(rep, ln)
    return ln


STOPWORDS = {'the', 'is', 'are', 'be', 'will', 'can', 'must', 'that', 'which', 'of', 'to', 'an', 'it', 'its',
             'when', 'if', 'has', 'have', 'only', 'because', 'after', 'before', 'you', 'your', 'this', 'these',
             'was', 'were', 'should', 'would', 'cannot', 'does', 'do'}


def looks_code(ln):
    """True when a line looks like SQL/command text rather than wrapped prose."""
    ln = ln.strip()
    return bool(KW_START.match(ln) or ln.endswith((';', ',')))


def is_prose(first):
    """Option whose first line reads like an English sentence ("The query fails ...")."""
    # ALL-CAPS words are SQL keywords/identifiers (TO, IS, WHEN, ONLY ...), so only count lower/Title case.
    words = re.findall(r"\b[A-Za-z][a-z]*\b", re.sub(r"'[^']*'|\"[^\"]*\"", ' ', first))
    hits = [w.lower() for w in words if w.lower() in STOPWORDS]
    return 'the' in hits or len(hits) >= 2


def join_cont(text, cont):
    """Append a continuation line to an option, keeping line breaks for SQL/code."""
    if not text:
        return cont
    lines = text.split('\n')
    code = not is_prose(lines[0]) and (looks_code(lines[-1]) or looks_code(cont))
    return text + ('\n' if code else ' ') + cont


def clean_lines(text):
    out = []
    for ln in text.replace('\r', '').split('\n'):
        # pdftotext puts a form feed before the first line of each page: keep that line.
        ln = re.sub('[\ue000-\uf8ff\u2022\u00a0\ufffd\t\f]', ' ', ln).rstrip()
        if any(p.search(ln) for p in NOISE):
            continue
        out += deglue(ln).split('\n')
    return out


def parse(text, strict):
    qre = Q_START_STRICT if strict else Q_START
    qs, cur, mode = [], None, None
    for ln in clean_lines(text):
        m = qre.match(ln)
        # A question with no answer line ends at the next sequential number (strict) or non-option number.
        if m and (cur is None or mode in ('expl', 'ans') or (mode == 'opt' and (strict or not OPT.match(ln)))):
            num = int(m.group(1))
            if cur is None or num == cur['num'] + 1 or mode in ('expl', 'ans'):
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
            cur['options'][-1][1] = join_cont(cur['options'][-1][1], ln.strip())
        elif mode in ('expl', 'ans'):
            mode = 'expl'; cur['expl'].append(ln.strip())
    return qs


def norm(s):
    return re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()


def finalize(q, exam, source):
    stem = '\n'.join(s for s in q['stem'] if s).strip()
    opts = [{'key': k, 'text': '\n'.join(l for l in (re.sub(r'[ \t]+', ' ', x).strip() for x in t.split('\n')) if l)}
            for k, t in q['options']]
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
        with open(f, 'rb') as fh:
            raw = fh.read()
        try:
            text = raw.decode('utf-8')
        except UnicodeDecodeError:   # soffice txt:Text writes the system 8-bit charset
            text = raw.decode('cp1252', errors='replace')
        out += [finalize(q, exam, source) for q in parse(text, strict)]
    json.dump(out, sys.stdout, ensure_ascii=False, indent=1)
