// Step-by-step self-assessment of part 2 (lines 21–26) by the FIPI 2027
// criteria (demo.pdf p. 19–41, "Критерии оценивания выполнения заданий с
// развёрнутым ответом"). The student answers concrete questions about HIS
// solution compared with the reference; the score follows from the answers.

export const MAX = { 21: 3, 22: 2, 23: 2, 24: 3, 25: 3, 26: 4 };

// Questions shown to the student. `spec` comes from the task:
//   { laws: [...], justification?: [...], requiresDrawing?: bool, dimensionless?: bool } — lines 22–26
//   { laws: [...] }                                                                       — line 21
export function questions(line, spec = {}) {
  line = Number(line);
  const laws = spec.laws || [];
  const q = [];
  if (line === 21) {
    q.push({ id: "answer", title: "Ответ на вопрос задачи", text: "Совпадает ли твой итоговый вывод с выводом эталона?", options: [["right", "Да, вывод верный"], ["wrong", "Нет или вывода нет"]] });
    laws.forEach((l, i) => q.push({ id: "law" + i, title: "Явление / закон", text: l, law: true, options: [["ok", "Назван и использован в объяснении"], ["inaccurate", "Упомянут неточно"], ["missing", "Не упомянут"]] }));
    q.push({ id: "reasoning", title: "Логика объяснения", text: spec.reasoning || "Как построены рассуждения от законов к ответу?", options: [["complete", "Полные, без ошибок"], ["flaw", "Есть один логический недочёт"], ["incomplete", "Не доведены до конца"], ["absent", "Объяснения нет"], ["errors", "Содержат ошибки"]] });
    q.push({ id: "extra", title: "Лишние записи", text: "Есть ли лишние записи, не отделённые от решения и не зачёркнутые?", options: [["no", "Нет"], ["yes", "Есть"]] });
    return q;
  }
  if (line === 26) {
    (spec.justification || []).forEach((j, i) => q.push({ id: "just" + i, title: "Критерий 1 · обоснование", text: j, options: [["yes", "Записано"], ["no", "Нет или с ошибкой"]] }));
  }
  laws.forEach((l, i) => q.push({ id: "law" + i, title: "Исходная формула / закон", text: l, law: true, options: [["ok", "Записан верно"], ["error", "Записан с ошибкой"], ["missing", "Не записан"]] }));
  q.push({ id: "transforms", title: "Преобразования", text: "Есть ли преобразования, направленные на решение? Если не хватает одной формулы или она ошибочна, оцени преобразования остальных формул.", options: [["done", "Да"], ["none", "Нет, только формулы"]] });
  q.push({ id: "calc", title: "Вычисления", text: "Преобразования и вычисления без ошибок и пропусков? При одной пропущенной или ошибочной формуле оцени логическую верность работы с остальными.", options: [["ok", "Да"], ["error", "Есть ошибка или пропуск"]] });
  q.push({ id: "notation", title: "Обозначения", text: "Описаны все новые буквенные обозначения (кроме данных в условии и стандартных)?", options: [["ok", "Да / новых обозначений нет"], ["missing", "Нет"]] });
  if (line >= 22 && spec.requiresDrawing) q.push({ id: "drawing", title: "Рисунок", text: "Сделан верный рисунок с указанием сил, действующих на тела?", options: [["ok", "Да"], ["missing", "Нет или с ошибкой"]] });
  q.push({ id: "extra", title: "Лишние записи", text: "Есть ли лишние записи, не отделённые от решения и не зачёркнутые?", options: [["no", "Нет"], ["yes", "Есть"]] });
  q.push({ id: "answer", title: "Ответ", text: spec.dimensionless ? "Совпадает ли безразмерный ответ с эталоном?" : "Совпадает ли числовой ответ с эталоном и указаны ли единицы?", options: spec.dimensionless ? [["full", "Верный ответ"], ["wrong", "Ответ неверный или отсутствует"]] : [["full", "Верный ответ с единицами"], ["nounits", "Число верное, единиц нет или они неверные"], ["wrong", "Ответ неверный или отсутствует"]] });
  return q;
}

export function complete(line, spec, a = {}) {
  return questions(line, spec).every((q) => a[q.id]);
}

// Returns { score, max, reason } — reason quotes the matching FIPI case.
export function score(line, spec = {}, a = {}) {
  line = Number(line);
  const max = MAX[line];
  if (!max) return { score: 0, max: 0, reason: "" };
  const laws = (spec.laws || []).map((_, i) => a["law" + i]);
  const okLaws = laws.filter((x) => x === "ok").length;
  const missing = laws.filter((x) => x === "missing").length;
  const erroneous = laws.filter((x) => x === "error" || x === "inaccurate").length;

  if (line === 21) {
    // FIPI 2025, задание 21. 2 балла: «один или несколько из недостатков», каждый сам по себе одиночный:
    // не более одного пропущенного закона И (ИЛИ) одной неточности И (ИЛИ) одного логического недочёта
    // И (ИЛИ) лишних записей. Два пропущенных закона — уже 1 балл.
    if (a.reasoning === "absent") return { score: 0, max, reason: "Без объяснения даже правильный ответ не даёт баллов." };
    const right = a.answer === "right";
    const inaccurate = laws.filter((x) => x === "inaccurate").length;
    const named = laws.length - missing;
    const reasoningOk = a.reasoning === "complete" || a.reasoning === "flaw";
    if (right && missing === 0 && inaccurate === 0 && a.reasoning === "complete" && a.extra === "no")
      return { score: 3, max, reason: "Верный ответ и полное объяснение с опорой на все нужные явления и законы." };
    if (right && missing <= 1 && inaccurate <= 1 && reasoningOk)
      return { score: 2, max, reason: "Верный ответ с объяснением, но есть один или несколько недостатков: не указан один закон/явление, один указан неточно, один логический недочёт, лишние записи." };
    if (right && missing === 2 && reasoningOk)
      return { score: 1, max, reason: "Верный ответ, но в объяснении не указаны два явления или закона." };
    if (missing === 0 && laws.length > 0 && (!reasoningOk || !right || inaccurate > 1))
      return { score: 1, max, reason: "Все нужные явления и законы названы, но рассуждения не доведены до конца или содержат ошибки (неверный ответ при полном наборе законов или несколько неточностей тоже ошибки в рассуждениях)." };
    if (missing > 0 && named > 0 && a.reasoning !== "errors")
      return { score: 1, max, reason: "Указаны не все явления и законы, но есть верные рассуждения, направленные на решение." };
    return { score: 0, max, reason: "Случай не соответствует критериям на 1–3 балла (например, верный ответ без объяснения)." };
  }

  const allLaws = laws.length > 0 && okLaws === laws.length;
  const transforms = a.transforms === "done";
  const answerFull = a.answer === "full";
  const k2max = line === 26 ? 3 : max;
  let k2 = 0, reason = "";
  const minor = a.calc !== "ok" || a.notation !== "ok" || a.extra === "yes" || !answerFull || (line >= 22 && spec.requiresDrawing && a.drawing !== "ok");
  if (allLaws && transforms && !minor) {
    k2 = k2max; reason = spec.dimensionless
      ? "Полное решение: все законы, обозначения, преобразования и верный ответ."
      : "Полное решение: все законы, обозначения, преобразования и верный ответ с единицами.";
  } else if (allLaws && transforms) {
    k2 = k2max - 1; reason = "Все законы записаны и есть преобразования, но есть недостаток: ошибка в вычислениях, нет описания обозначений" + (line >= 22 && spec.requiresDrawing ? " или рисунка" : "") + ", лишние записи или ошибка в ответе/единицах.";
  } else if (k2max === 3 && ((allLaws && !transforms) || (laws.length > 1 && missing + erroneous === 1 && transforms && a.calc === "ok"))) {
    k2 = 1; reason = allLaws ? "Записаны только нужные законы и формулы без преобразований." : "Одна исходная формула отсутствует или записана с ошибкой, но преобразования с остальными логически верны.";
  } else {
    k2 = 0; reason = k2max === 2 ? "Для 1 балла нужны все исходные формулы и преобразования, направленные на решение." : "Случай не соответствует критериям на 1–3 балла.";
  }
  if (line !== 26) return { score: k2, max, reason };
  const just = (spec.justification || []).map((_, i) => a["just" + i]);
  const k1 = just.length > 0 && just.every((x) => x === "yes") ? 1 : 0;
  return {
    score: k1 + k2, max, k1, k2,
    reason: `Критерий 1 (обоснование): ${k1} б. ${k1 ? "Все элементы обоснования есть." : "В обосновании не хватает элемента или есть ошибка."} Критерий 2 (решение): ${k2} б. ${reason}`,
  };
}
