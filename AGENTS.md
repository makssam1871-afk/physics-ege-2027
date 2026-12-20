# AGENTS.md

Проект: офлайн-тренажёр по физике ЕГЭ 2027 (`2027.2.0`, React 19 + esbuild + Android WebView).

- Данные: `source-data/questions.json` (59 основных + 59 аналогов = 118 проверенных карточек, 0 неподтверждённых), `catalogue.json`, `coverage.json`. Реестр URL/страниц: `docs/SOURCES_2027.csv`.
- Архитектура: `src/app.jsx` + `src/ui/` (8 модулей), `src/live-scenes.jsx` + `src/scenes/` (5 модулей).
- Источник: только проверяемые (`fipi_demo_2027`, `fipi_demo_2025`, `sdamgia`) с реальным URL и `pdf_page` / `problem_id`.
- Сборка web: `node build-web.cjs`.
- Проверки: `node --test tests/*.test.mjs`, `node qa-answers.mjs`, `node qa-science.mjs`, `node qa-dynamics.mjs`, `python3 scripts/validate-bank.py`, `python3 scripts/qa-vector-facts.py`.
- Сборка preview APK: `ANDROID_SDK_ROOT="$HOME/android-sdk" PREVIEW=1 bash build-apk.sh`.
- Внешние ссылки в WebView заблокированы (`connect-src 'none'`); открываются только по `https://` в системном браузере.
