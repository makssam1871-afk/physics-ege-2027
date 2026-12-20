"""Readable dump of the bank (no SVG markup; SVG text labels are kept) for review."""
import json, re, sys, html
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/bank_dump'
qs = json.load(open(f'{ROOT}/source-data/questions.json'))

def svg_text(fig):
    if not fig or not isinstance(fig, dict):
        return ''
    svg = fig.get('svg') or ''
    labels = re.findall(r'<text[^>]*>(.*?)</text>', svg, flags=re.S)
    labels = [html.unescape(re.sub(r'<[^>]+>', '', l)).strip() for l in labels]
    aria = re.search(r'aria-label="([^"]*)"', svg)
    return (('[' + aria.group(1) + '] ') if aria else '') + ' | '.join(l for l in labels if l)

def steps_txt(steps, full):
    out = []
    for i, s in enumerate(steps):
        a = s.get('ask') or {}
        out.append(f'  STEP {i+1}: {a.get("prompt","")} (kind={a.get("kind")}, answer={a.get("answer")}, tol={a.get("tolerance")})')
        if full:
            for o in a.get('options', []) or []:
                out.append(f'     {"*" if o.get("correct") else "-"} {o.get("text")}')
            out.append(f'     say: {s.get("say")}')
            out.append(f'     hint: {s.get("hint")}')
            out.append(f'     simpler: {s.get("simpler")}')
    return '\n'.join(out)

def dump(q, full):
    w = q['walkthrough']; t = w.get('twin') or {}
    parts = [f'=== #{q["id"]} line {q["task_number"]} answer={q["correct_answer"]}',
             q['content'], 'FIG: ' + svg_text(q.get('figure')),
             f'answerSpec={w.get("answerSpec")}']
    if q.get('options'): parts.append(f'options={q.get("options")}')
    parts.append(steps_txt(w.get('steps', []), full))
    parts.append('WRITEUP: ' + (w.get('writeup') or ''))
    parts.append(f'--- twin answer={t.get("answer")} answerSpec={t.get("answerSpec")}')
    parts.append(t.get('content', ''))
    parts.append('FIG: ' + svg_text(t.get('figure')))
    parts.append(steps_txt(t.get('steps', []), full))
    parts.append('WRITEUP: ' + (t.get('writeup') or ''))
    return '\n'.join(parts)

with open(OUT + '_short.txt', 'w') as f:
    for q in qs:
        f.write(dump(q, False) + '\n\n')
with open(OUT + '_full.txt', 'w') as f:
    for q in qs:
        f.write(dump(q, True) + '\n\n')
print('ok', len(qs))
