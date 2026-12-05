"""Apply overrides + AI notes to an existing bank without re-parsing.
Usage: python3 -I scripts/parse-dumps/apply_notes.py 1z0-082 [public/dump]"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from merge import apply_overrides  # noqa: E402

exam = sys.argv[1]
out = os.path.join(sys.argv[2] if len(sys.argv) > 2 else 'public/dump', exam + '.json')
bank = json.load(open(out, encoding='utf-8'))
apply_overrides(bank, exam)
json.dump(bank, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(out, 'notes:', sum(1 for q in bank if q.get('note')))
