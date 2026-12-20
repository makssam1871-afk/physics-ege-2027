"""Compare the independent solver's answers with the bank (qa/second-solver/raw.json).
Writes qa/second-solver/comparison.json and prints mismatches / flagged issues."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
qs = {q['id']: q for q in json.load(open(os.path.join(ROOT, 'source-data', 'questions.json')))}
raw = json.load(open(os.path.join(ROOT, 'qa', 'second-solver', sys.argv[1] if len(sys.argv) > 1 else 'raw.json')))
MULTI = {5, 9, 14, 18, 20}
MATCH = {6, 10, 15, 17}


def num(s):
    s = str(s).replace('−', '-').replace(' ', '').replace(',', '.')
    m = re.match(r'^[-+]?\d*\.?\d+(e[-+]?\d+)?$', s, re.I)
    return float(s) if m else None


def same(line, a, b, tol):
    a, b = str(a).strip(), str(b).strip()
    if line in MULTI:
        return sorted(re.sub(r'\D', '', a)) == sorted(re.sub(r'\D', '', b))
    if line in MATCH:
        return re.sub(r'\D', '', a) == re.sub(r'\D', '', b)
    if line == 19:
        return re.sub(r'[^\d,]', '', a.replace('.', ',').replace('±', '')) == re.sub(r'[^\d,]', '', b.replace('±', ''))
    na, nb = num(a), num(b)
    if na is not None and nb is not None:
        return abs(na - nb) <= max(tol, 1e-9, abs(nb) * 1e-3)
    return a.lower().replace(' ', '') == b.lower().replace(' ', '')


rows = []
for r in raw:
    q = qs[r['id']]
    t = q['walkthrough']['twin']
    bank = q['correct_answer'] if r['variant'] == 'main' else t['answer']
    spec = (t.get('answerSpec') if r['variant'] == 'twin' else None) or q['walkthrough'].get('answerSpec') or {}
    tol = spec.get('tolerance', 0)
    line = q['task_number']
    ok = None if 'error' in r or line == 21 else same(line, r.get('answer', ''), bank, tol)
    multi_true = None
    if line in MULTI and r.get('statements'):
        multi_true = ''.join(str(s['n']) for s in r['statements'] if s.get('verdict') is True)
    rows.append({'id': r['id'], 'variant': r['variant'], 'line': line, 'bank': bank, 'solver': r.get('answer'),
                 'match': ok, 'solver_true_statements': multi_true, 'issues': r.get('issues', ''),
                 'confidence': r.get('confidence'), 'reasoning': r.get('reasoning', '')[:600], 'error': r.get('error')})
json.dump(rows, open(os.path.join(ROOT, 'qa', 'second-solver', 'comparison.json'), 'w'), ensure_ascii=False, indent=1)
mism = [x for x in rows if x['match'] is False]
print(f"total {len(rows)}, match {sum(1 for x in rows if x['match'])}, mismatch {len(mism)}, "
      f"not compared {sum(1 for x in rows if x['match'] is None)}")
for x in mism:
    print(f"MISMATCH #{x['id']} {x['variant']} line {x['line']}: bank={x['bank']} solver={x['solver']} | {x['issues'][:300]}")
for x in rows:
    if x['issues'] and x['match'] is not False:
        print(f"ISSUE #{x['id']} {x['variant']} line {x['line']}: {x['issues'][:300]}")
