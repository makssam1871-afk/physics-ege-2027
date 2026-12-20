"""Authoring helper (runs in the SureThing sandbox: uses the built-in invoke_llm).
  hints     — per-step hint/simpler texts specific to each task, validated;
  selfcheck — FIPI self-assessment specs (laws / justification) for lines 21–26.
Results are cached in qa/v9-llm/<mode>.json so that the run can be resumed.
usage: python3 tools/llm_author.py hints|selfcheck [ids,comma]"""
import json, os, re, sys, time, threading, concurrent.futures as cf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'qa', 'v9-llm'); os.makedirs(OUT, exist_ok=True)
MODES = sys.argv[1].split(',')
only = set(int(x) for x in sys.argv[2].split(',')) if len(sys.argv) > 2 else None
qs = json.load(open(os.path.join(ROOT, 'source-data', 'questions.json')))

BANNED = ['систему си', 'в си,', 'ориентир', 'основное соотношение', 'внимательно проверь', 'проверь порядок величины',
          'проследи её изменение', 'проверь единицы', 'переведи все исходные', 'шаг за шагом', 'базовое соотношение']
NUM = re.compile(r'\d+(?:[.,]\d+)?')
_lock = threading.Lock(); _calls = []
def llm(p, model='sonnet'):
    while True:
        with _lock:
            now = time.time()
            while _calls and now - _calls[0] > 61: _calls.pop(0)
            if len(_calls) < 9: _calls.append(now); break
            wait = 61 - (now - _calls[0])
        time.sleep(max(wait, 1))
    res, err = invoke_llm(p, model=model, timeout_s=240, max_output_tokens=6000)
    if err and 'Rate limited' in str(err):
        m = re.search(r'Retry after (\d+)', str(err)); time.sleep(int(m.group(1)) + 2 if m else 30); return llm(p, model)
    return res, err
def parse(txt):
    if not txt: return None
    t = re.sub(r'^```(?:json)?', '', txt.strip()).strip(); t = re.sub(r'```$', '', t).strip()
    m = re.search(r'[\[{].*[\]}]', t, flags=re.S)
    try: return json.loads(m.group(0)) if m else None
    except Exception: return None

def variants():
    for q in qs:
        if only and q['id'] not in only: continue
        w = q['walkthrough']; t = w.get('twin') or {}
        yield q['id'], 'main', q['task_number'], q['content'], w.get('steps', []), w.get('writeup', '')
        yield q['id'], 'twin', q['task_number'], t.get('content', ''), t.get('steps', []), t.get('writeup', '')

# ---------------------------------------------------------------- hints
def hint_prompt(line, content, steps, feedback=''):
    blocks = []
    for i, s in enumerate(steps, 1):
        a = s['ask']; right = [o['text'] for o in a['options'] if o.get('correct')][0]
        wrong = '; '.join(f"«{o['text']}» ({o.get('why','')})" for o in a['options'] if not o.get('correct'))
        blocks.append(f"ШАГ {i}\nВопрос ученику: {a['prompt']}\nВерный вариант: {right}\nНеверные варианты: {wrong}\nРазбор: {s.get('say','')}")
    return f"""Ты — репетитор по физике (ЕГЭ). Ученик решает задачу по шагам и нажимает «Подсказка» или «Объясни проще». Напиши для КАЖДОГО шага две разные подсказки именно ПО ЭТОЙ ЗАДАЧЕ.

ЗАДАЧА (линия {line}):
{content}

{chr(10).join(blocks)}

ТРЕБОВАНИЯ
• hint — 1–2 предложения. Наводящий вопрос или указание, на что смотреть В ЭТОЙ ЗАДАЧЕ: какая сила, какой закон, какая величина, какой участок графика, какая строка таблицы, какое утверждение. Подводит к вопросу шага, но НЕ называет ответ шага и не пересказывает верный вариант.
• simpler — 2–3 предложения, проще и мельче: разложи шаг на два маленьких действия простыми словами (уровень 9 класса), можно использовать числа из условия, но НЕ давай итоговое число/вывод шага.
• Запрещены общие фразы, которые подошли бы к любой задаче: «проверь единицы», «переведи в СИ», «внимательно», «ориентир», «основное соотношение», «шаг за шагом». О единицах пиши только если в этом шаге нужен конкретный перевод (например, 80 см = … м) — и тогда с конкретными числами задачи.
• Подсказки разных шагов не должны повторять друг друга ни дословно, ни по смыслу. Формулы — в $...$ (LaTeX), текст по-русски.
{feedback}
Верни ТОЛЬКО JSON-массив из {len(steps)} объектов: [{{"hint": "...", "simpler": "..."}}, ...]"""

def check_hints(steps, out, seen):
    if not isinstance(out, list) or len(out) != len(steps): return 'нужен массив ровно из %d объектов' % len(steps)
    for i, (s, o) in enumerate(zip(steps, out), 1):
        if not isinstance(o, dict) or not isinstance(o.get('hint'), str) or not isinstance(o.get('simpler'), str): return f'шаг {i}: нужны строки hint и simpler'
        right = [x['text'] for x in s['ask']['options'] if x.get('correct')][0]
        ctx = s['ask']['prompt']
        for k in ('hint', 'simpler'):
            txt = o[k].strip(); low = txt.lower()
            if len(txt) < 25 or len(txt) > 420: return f'шаг {i}: {k} длиной {len(txt)} символов (нужно 25–420)'
            for b in BANNED:
                if b in low: return f'шаг {i}: {k} содержит запрещённую общую фразу «{b}»'
            secret = {n for n in NUM.findall(re.sub(r'\$', '', right)) if n not in ctx and n not in ''.join(NUM.findall(ctx))}
            leak = [n for n in secret if re.search(r'(?<![\d,.])' + re.escape(n) + r'(?![\d])', txt)]
            if leak and len(secret) <= 2: return f'шаг {i}: {k} раскрывает итог шага ({leak[0]})'
            if txt in seen: return f'шаг {i}: {k} повторяет другую подсказку'
        if o['hint'].strip() == o['simpler'].strip(): return f'шаг {i}: hint и simpler совпадают'
    return None

def run_hints(job):
    qid, var, line, content, steps, _ = job
    if not steps: return {'id': qid, 'variant': var, 'steps': []}
    fb = ''; last = None
    for attempt in range(4):
        res, err = llm(hint_prompt(line, content, steps, fb))
        out = parse(res); bad = check_hints(steps, out, GLOBAL_SEEN) if out is not None else 'не удалось разобрать JSON'
        if bad is None:
            with _lock:
                for o in out: GLOBAL_SEEN.add(o['hint'].strip()); GLOBAL_SEEN.add(o['simpler'].strip())
            return {'id': qid, 'variant': var, 'steps': [{'hint': o['hint'].strip(), 'simpler': o['simpler'].strip()} for o in out]}
        last = bad; fb = f'\nВ ПРОШЛОЙ ПОПЫТКЕ ОШИБКА: {bad}. Исправь.\n'
    return {'id': qid, 'variant': var, 'error': last}
GLOBAL_SEEN = set()

# ---------------------------------------------------------------- selfcheck
def sc_prompt(line, content, writeup):
    extra = ('Для линии 26 дополнительно составь "justification": 1–3 коротких пункта обоснования применимости законов, которые эксперт требует по критерию 1 (например: какая система отсчёта и почему она инерциальная; почему тело можно считать материальной точкой; почему газ/процесс можно описывать выбранным законом; почему сила/ток считается постоянной).'
             if line == 26 else '')
    what = ('"laws" — 2–4 пункта: какие явления и законы физики должны быть названы в полном объяснении (каждый — короткой фразой, например «Явление самоиндукции: при росте тока в катушке возникает ЭДС $\\\\mathcal E=-L\\\\,\\\\Delta I/\\\\Delta t$»).'
            if line == 21 else '"laws" — 2–5 пунктов: исходные формулы и законы, без которых решение по критериям ФИПИ не засчитывается (каждый — короткой фразой с формулой в $...$, например «Второй закон Ньютона: $ma=F_1-F_2$»). Не включай промежуточные преобразования и числовые подстановки.')
    return f"""Ты — эксперт ЕГЭ по физике. Для задания линии {line} с развёрнутым ответом составь перечень проверки по критериям ФИПИ для самооценки ученика.

УСЛОВИЕ:
{content}

ЭТАЛОННОЕ РЕШЕНИЕ:
{writeup}

{what} {extra}
Опирайся только на эталонное решение. Формулы — LaTeX в $...$ (в JSON экранируй обратные слеши двойным \\\\). Текст по-русски.
Верни ТОЛЬКО JSON: {{"laws": ["..."], "justification": ["..."]}} (justification — пустой массив, если линия не 26)."""

def run_sc(job):
    qid, var, line, content, steps, writeup = job
    fb = ''; last = None
    for attempt in range(3):
        res, err = llm(sc_prompt(line, content, writeup) + fb)
        out = parse(res)
        ok = isinstance(out, dict) and isinstance(out.get('laws'), list) and 2 <= len(out['laws']) <= 6 and all(isinstance(x, str) and 8 < len(x) < 300 for x in out['laws'])
        if ok and line == 26: ok = isinstance(out.get('justification'), list) and 1 <= len(out['justification']) <= 4
        if ok: return {'id': qid, 'variant': var, 'line': line, 'laws': out['laws'], 'justification': out.get('justification', []) if line == 26 else []}
        last = str(res)[:200] or str(err); fb = '\nПРОШЛАЯ ПОПЫТКА НЕВАЛИДНА, верни корректный JSON строго по схеме.'
    return {'id': qid, 'variant': var, 'error': last}

def main(mode):
    global GLOBAL_SEEN
    path = os.path.join(OUT, mode + '.json')
    done = {}
    if os.path.exists(path):
        for r in json.load(open(path)): done[(r['id'], r['variant'])] = r
    jobs = [j for j in variants() if (mode != 'selfcheck' or j[2] >= 21)]
    todo = [j for j in jobs if (j[0], j[1]) not in done or 'error' in done[(j[0], j[1])]]
    if mode == 'hints':
        for r in done.values():
            for s in r.get('steps', []): GLOBAL_SEEN.add(s['hint']); GLOBAL_SEEN.add(s['simpler'])
    print(mode, 'jobs', len(jobs), 'todo', len(todo), flush=True)
    fn = run_hints if mode == 'hints' else run_sc
    n = 0
    with cf.ThreadPoolExecutor(max_workers=8) as ex:
        for r in ex.map(fn, todo):
            done[(r['id'], r['variant'])] = r; n += 1
            print(n, r['id'], r['variant'], ('ERR ' + r['error'][:100]) if 'error' in r else 'ok', flush=True)
            if n % 5 == 0: json.dump(sorted(done.values(), key=lambda r: (r['id'], r['variant'])), open(path, 'w'), ensure_ascii=False, indent=1)
    json.dump(sorted(done.values(), key=lambda r: (r['id'], r['variant'])), open(path, 'w'), ensure_ascii=False, indent=1)
    print('saved', path, flush=True)

for _m in MODES: main(_m)
