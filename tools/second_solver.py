"""Independent second solver for the bank.

For each of the 170 problems (85 main + 85 twins) the solver receives ONLY the
statement, the figure (SVG markup, styling stripped) and nothing from the
bank's answer/steps/writeup. It returns its own answer plus, for multiple
choice lines, a true/false verdict for every statement. Results are written to
qa/second-solver/raw.json and compared with the bank by compare_solver.py.

Runs inside the SureThing sandbox (uses the built-in invoke_llm helper).
usage: python3 tools/second_solver.py [ids,comma,separated] [--model sonnet]
"""
import json, re, sys, os, concurrent.futures as cf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'qa', 'second-solver')
os.makedirs(OUT, exist_ok=True)
qs = json.load(open(os.path.join(ROOT, 'source-data', 'questions.json')))

args = [a for a in sys.argv[1:] if not a.startswith('--')]
model = 'sonnet'
if '--model' in sys.argv:
    model = sys.argv[sys.argv.index('--model') + 1]
    args = [a for a in args if a != model]
only = set(int(x) for x in args[0].split(',')) if args else None
tag = ''
if '--tag' in sys.argv:
    tag = sys.argv[sys.argv.index('--tag') + 1]
    args = [a for a in args if a != tag]
    only = set(int(x) for x in args[0].split(',')) if args else None

def clean_svg(svg):
    svg = re.sub(r'<!--.*?-->', '', svg, flags=re.S)
    svg = re.sub(r'\s(style|font-family|font-weight|fill-opacity|stroke-linecap|stroke-linejoin|role|xmlns)="[^"]*"', '', svg)
    svg = re.sub(r'\s+', ' ', svg)
    return svg

MULTI = {5, 9, 14, 18, 20}
MATCH = {6, 10, 15, 17}

def prompt_for(line, content, fig):
    fig_txt = ''
    if fig and fig.get('svg'):
        fig_txt = ('\n\nРИСУНОК (SVG; координаты пикселей — используйте подписи осей и засечки, '
                   'чтобы восстановить численные значения графика/схемы):\n' + clean_svg(fig['svg']))
    kind = ''
    if line in MULTI:
        kind = ('Это задание с выбором нескольких верных утверждений (линия %d). Для КАЖДОГО утверждения '
                'дайте вердикт true/false с кратким обоснованием, а в "answer" запишите цифры всех верных '
                'утверждений в порядке возрастания (без пробелов).' % line)
    elif line in MATCH:
        kind = ('Это задание на соответствие/изменение величин (линия %d). В "answer" запишите цифры ответа '
                'строго в порядке, требуемом условием (без пробелов).' % line)
    elif line == 21:
        kind = ('Это качественная задача (линия 21). В "answer" дайте короткий итоговый ответ (вывод), '
                'в "reasoning" — объяснение с указанием законов/явлений.')
    else:
        kind = ('В "answer" запишите только число в тех единицах, которые требует условие '
                '(десятичный разделитель — запятая; для ответа вида x ± Δx запишите "x±Δx").')
    return f"""Вы — эксперт-физик, независимо решающий задачу формата ЕГЭ по физике. Решите задачу САМОСТОЯТЕЛЬНО и аккуратно.
Используйте g = 10 м/с², если в условии не сказано иное; стандартные константы школьного справочника ЕГЭ
(R = 8,31 Дж/(моль·К), k = 1,38·10⁻²³ Дж/К, e = 1,6·10⁻¹⁹ Кл, h = 6,6·10⁻³⁴ Дж·с, c = 3·10⁸ м/с, k_e = 9·10⁹ Н·м²/Кл², μ₀ = 4π·10⁻⁷ Гн/м, mₑ = 9,1·10⁻³¹ кг).
{kind}
Если условие некорректно, неоднозначно, противоречит рисунку или допускает больше одного верного ответа — обязательно опишите это в "issues".

УСЛОВИЕ:
{content}{fig_txt}

Верните ТОЛЬКО JSON без markdown-обёртки:
{{"answer": "...", "statements": [{{"n": 1, "verdict": true, "why": "..."}}], "reasoning": "краткое решение с формулами и числами", "issues": "" , "confidence": 0.0}}
(поле statements — только для заданий с выбором утверждений, иначе пустой список)"""

def parse(txt):
    if txt is None:
        return None
    t = txt.strip()
    t = re.sub(r'^```(?:json)?', '', t).strip()
    t = re.sub(r'```$', '', t).strip()
    m = re.search(r'\{.*\}', t, flags=re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(0))
    except Exception:
        return None

jobs = []
for q in qs:
    if only and q['id'] not in only:
        continue
    jobs.append((q['id'], 'main', q['task_number'], q['content'], q.get('figure')))
    t = q['walkthrough'].get('twin') or {}
    jobs.append((q['id'], 'twin', q['task_number'], t.get('content', ''), t.get('figure')))

import threading, time
_lock = threading.Lock()
_calls = []
def llm(p):
    # global limiter: the sandbox allows 10 LLM calls/minute
    while True:
        with _lock:
            now = time.time()
            while _calls and now - _calls[0] > 61:
                _calls.pop(0)
            if len(_calls) < 9:
                _calls.append(now)
                break
            wait = 61 - (now - _calls[0])
        time.sleep(max(wait, 1))
    res, err = invoke_llm(p, model=model, timeout_s=240, max_output_tokens=4000)
    if err and 'Rate limited' in str(err):
        m = re.search(r'Retry after (\d+)', str(err))
        time.sleep(int(m.group(1)) + 2 if m else 30)
        return llm(p)
    return res, err

def run(job):
    qid, var, line, content, fig = job
    p = prompt_for(line, content, fig)
    last_err = None
    for attempt in range(3):
        res, err = llm(p)
        data = parse(res)
        if data is not None:
            return {'id': qid, 'variant': var, 'line': line, 'model': model, **data}
        last_err = err or ('unparseable: ' + str(res)[:300])
    return {'id': qid, 'variant': var, 'line': line, 'model': model, 'error': str(last_err)}

path = os.path.join(OUT, f'raw{tag}.json')
existing = {}
if os.path.exists(path):
    for r in json.load(open(path)):
        existing[(r['id'], r['variant'])] = r
todo = [j for j in jobs if (j[0], j[1]) not in existing or 'error' in existing[(j[0], j[1])] or only]
print('jobs', len(jobs), 'todo', len(todo), flush=True)
with cf.ThreadPoolExecutor(max_workers=9) as ex:
    for r in ex.map(run, todo):
        existing[(r['id'], r['variant'])] = r
        print(r['id'], r['variant'], r.get('answer'), ('ERR ' + r['error'][:80]) if 'error' in r else '', flush=True)
json.dump(sorted(existing.values(), key=lambda r: (r['id'], r['variant'])), open(path, 'w'), ensure_ascii=False, indent=1)
print('saved', path)
