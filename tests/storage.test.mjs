import assert from "node:assert/strict";
import { createStore, localBackend, nativeBackend, split, join, LEGACY_KEY, PREFIX } from "../src/storage.mjs";
import { fresh, sanitizeState, validateBackup, answerFormatIssue } from "../src/logic.mjs";

function memLS() {
  const m = new Map();
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i],
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _m: m,
  };
}

// split/join roundtrip
const s0 = { ...fresh(), solved: { 1001: true }, notes: { 1001: "x" }, extraField: 5 };
assert.deepEqual(join(split(s0)), s0);

// legacy migration (browser)
{
  const ls = memLS();
  ls.setItem(LEGACY_KEY, JSON.stringify(s0));
  const st = createStore(localBackend(ls));
  const loaded = st.load();
  assert.equal(loaded.legacy, true);
  assert.deepEqual(loaded.state, s0);
  const written = st.save(loaded.state);
  assert.ok(written.includes("meta") && written.includes("solved"));
  assert.equal(ls.getItem(LEGACY_KEY), null, "legacy key removed after first full save");
  // next start reads sections
  const st2 = createStore(localBackend(ls));
  const l2 = st2.load();
  assert.equal(l2.legacy, false);
  assert.deepEqual(l2.state, s0);
  // only changed sections are written
  const next = { ...l2.state, seconds: 30 };
  assert.deepEqual(st2.save(next), ["meta"]);
  const next2 = { ...next, notes: { 1001: "y" } };
  assert.deepEqual(st2.save(next2), ["notes"]);
  assert.deepEqual(st2.save(next2), []);
  assert.ok(ls.getItem(PREFIX + "notes").includes("y"));
  // removing a section key deletes it
  const { notes, ...noNotes } = next2;
  assert.deepEqual(st2.save(noNotes), ["notes"]);
  assert.equal(ls.getItem(PREFIX + "notes"), null);
}

// native backend (Android bridge contract)
{
  const prefs = new Map();
  let legacy = JSON.stringify(s0);
  const native = {
    loadState: () => legacy,
    clearLegacyState: () => { legacy = ""; },
    loadSections: () => JSON.stringify(Object.fromEntries(prefs)),
    saveSections: (json) => {
      for (const [k, v] of Object.entries(JSON.parse(json))) v === null ? prefs.delete(k) : prefs.set(k, v);
    },
  };
  const st = createStore(nativeBackend(native, memLS()));
  const l = st.load();
  assert.equal(l.legacy, true);
  st.save(l.state);
  assert.equal(legacy, "", "native legacy string cleared");
  assert.ok(prefs.size >= 5);
  const st2 = createStore(nativeBackend(native, memLS()));
  assert.deepEqual(st2.load().state, s0);
  // a single timer tick writes only the small meta section, not the whole progress
  const big = { ...s0, notes: Object.fromEntries(Array.from({ length: 300 }, (_, i) => [i, "заметка ".repeat(100)])) };
  st2.save(big);
  let sent = "";
  native.saveSections = (json) => { sent = json; };
  st2.save({ ...big, seconds: 60 });
  assert.ok(sent.length < 400, "tick payload is small: " + sent.length);
}
// a corrupted section on the device is skipped and reported, the rest still loads
{
  const ls = memLS();
  const st = createStore(localBackend(ls));
  st.save(s0);
  ls.setItem(PREFIX + "notes", "{broken json");
  const l = createStore(localBackend(ls)).load();
  assert.deepEqual(l.bad, ["notes"]);
  assert.deepEqual(l.state.solved, s0.solved, "other sections survive");
  assert.ok(createStore(localBackend(ls)).rawDump().includes("{broken json"), "raw copy keeps the broken text for recovery");
}
// tolerant start-up: bad entries are dropped per section, valid progress is kept
{
  const legacy = { ...fresh(), solved: { 1001: true }, errors: { 1001: 2 }, days: "boom", seconds: -5 };
  const { state, dropped } = sanitizeState(legacy);
  assert.ok(dropped.includes("days") && dropped.includes("seconds"));
  assert.deepEqual(state.solved, { 1001: true });
  assert.deepEqual(state.days, {});
  assert.equal(state.seconds, 0);
  const ex = sanitizeState({ ...fresh(), exams: { history: [], current: { tasks: "boom" } } });
  assert.ok(ex.dropped.includes("exams"));
  assert.equal(ex.state.exams.current, null);
}
// imported backups stay strict
{
  const ids = new Set([1001]);
  const good = { ...fresh(), solved: { 1001: true } };
  assert.doesNotThrow(() => validateBackup(good, ids, new Set()));
  assert.throws(() => validateBackup({ ...good, exams: { history: [], current: { tasks: "boom" } } }, ids, new Set()));
  assert.throws(() => validateBackup({ ...good, generated: { 7: "boom" } }, ids, new Set()));
}
// a format slip is reported as a hint, not as a wrong answer
{
  const qn = { correct_answer: "0,25", walkthrough: { steps: [], twin: { answer: "4", steps: [] } } };
  const qd = { correct_answer: "[2,4]", walkthrough: { steps: [], twin: { answer: "[1,3]", steps: [] } } };
  assert.ok(answerFormatIssue(qn, "main", ""));
  assert.ok(answerFormatIssue(qn, "main", "0,25 м"));
  assert.equal(answerFormatIssue(qn, "main", "0,25"), null);
  assert.equal(answerFormatIssue(qn, "main", "0.3"), null, "a wrong number is not a format slip");
  assert.equal(answerFormatIssue(qn, "twin", "2.5e-1"), null);
  assert.ok(answerFormatIssue(qd, "main", "два и четыре"));
  assert.equal(answerFormatIssue(qd, "main", "24"), null);
}
console.log("storage tests: PASS");

// A failed migration must retry ALL sections, not clean up the last good copy.
{
 const ls = memLS(); ls.setItem(LEGACY_KEY, JSON.stringify(s0));
 const backend = localBackend(ls), save = backend.saveSections;
 const st = createStore(backend); st.load();
 backend.saveSections = changes => { save({ meta: changes.meta }); throw Error('quota'); };
 assert.throws(() => st.save(s0), /quota/);
 assert.ok(st.legacyPending && ls.getItem(LEGACY_KEY));
 backend.saveSections = save;
 assert.ok(st.save(s0).includes('notes'));
 assert.deepEqual(createStore(backend).load().state, s0);
 assert.equal(ls.getItem(LEGACY_KEY), null);
}
{
 let ok = false, cleared = false;
 const native = {loadState:()=>JSON.stringify(s0), saveSections:()=>ok, clearLegacyState:()=>{cleared=true}};
 const store = createStore(nativeBackend(native, memLS())); store.load();
 assert.throws(()=>store.save(s0)); assert.equal(cleared,false);
 ok = true; assert.ok(store.save(s0).includes('notes')); assert.ok(cleared);
}
