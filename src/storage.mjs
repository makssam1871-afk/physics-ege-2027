// Progress storage split into independent sections.
//
// Before 0.6.0 the whole progress object was serialised into ONE string
// (localStorage "physics-offline-v1" / SharedPreferences "trainer"→"state") and
// rewritten on every change (timer ticks every 30 s included). The cost grew
// with history (days, notes, runs). Now every top-level section lives under its
// own key and only sections whose content actually changed are written.
//
// Backends:
//   * Android: window.OfflineStore.loadSections()/saveSections(json)/clearLegacyState()
//     (SharedPreferences file "trainer_v2", one key per section)
//   * Browser/WebView fallback: localStorage keys "physics-offline-v2:<section>"
// Legacy data ("physics-offline-v1" or the native "state" string) is migrated
// once on first start and the legacy key is removed after the first full write.

export const LEGACY_KEY = "physics-offline-v1";
export const PREFIX = "physics-offline-v2:";
export const RECOVERY_KEY = "physics-offline-recovery";
// Every top-level key of the progress object except these goes to "meta".
export const SECTIONS = [
  "solved",
  "guided",
  "twins",
  "runs",
  "errors",
  "labs",
  "notes",
  "scores",
  "days",
  "needsReview",
  "drafts",
  "exams",
  "generated",
];

export function split(state) {
  const out = { meta: {} };
  for (const [k, v] of Object.entries(state || {})) {
    if (SECTIONS.includes(k)) out[k] = v;
    else out.meta[k] = v;
  }
  return out;
}

export function join(sections) {
  const state = { ...(sections.meta || {}) };
  for (const k of SECTIONS) if (sections[k] !== undefined) state[k] = sections[k];
  return state;
}

export function localBackend(ls) {
  return {
    kind: "local",
    loadLegacy: () => ls.getItem(LEGACY_KEY),
    clearLegacy: () => ls.removeItem(LEGACY_KEY),
    loadSections() {
      const out = {};
      for (let i = 0; i < ls.length; i++) {
        const key = ls.key(i);
        if (key && key.startsWith(PREFIX)) out[key.slice(PREFIX.length)] = ls.getItem(key);
      }
      return out;
    },
    saveSections(changed) {
      for (const [k, v] of Object.entries(changed)) {
        if (v === null) ls.removeItem(PREFIX + k);
        else ls.setItem(PREFIX + k, v);
      }
    },
    saveRecovery: (text) => ls.setItem(RECOVERY_KEY, text || ""),
  };
}

export function nativeBackend(native, ls) {
  return {
    kind: "native",
    loadLegacy: () => native.loadState?.() || (ls && ls.getItem(LEGACY_KEY)) || "",
    clearLegacy() {
      if (native.clearLegacyState?.() === false) throw new Error("Ошибка завершения миграции");
      try { ls && ls.removeItem(LEGACY_KEY); } catch {}
    },
    loadSections() {
      const text = native.loadSections();
      return text ? JSON.parse(text) : {};
    },
    saveSections(changed) {
      if (native.saveSections(JSON.stringify(changed)) === false)
        throw new Error("Android: запись прогресса не подтверждена");
    },
    saveRecovery(text) {
      try { ls && ls.setItem(RECOVERY_KEY, text || ""); } catch {}
    },
  };
}

export function pickBackend(win) {
  const ls = win.localStorage;
  if (win.OfflineStore && typeof win.OfflineStore.saveSections === "function")
    return nativeBackend(win.OfflineStore, ls);
  return localBackend(ls);
}

export function createStore(backend) {
  const cache = {}; // section -> last written JSON
  let legacyPending = false;
  return {
    backend,
    // Returns {state, raw, legacy} or null when nothing is stored.
    load() {
      const legacy = backend.loadLegacy();
      if (legacy) {
        legacyPending = true;
        return { state: JSON.parse(legacy), raw: legacy, legacy: true };
      }
      const sec = backend.loadSections();
      const keys = Object.keys(sec).filter((k) => k === "meta" || SECTIONS.includes(k));
      if (!keys.length) return null;
      // A section that can't be parsed is skipped (and reported in `bad`) instead of
      // failing the whole load: the other sections stay usable.
      const parsed = {}, bad = [];
      for (const k of keys) {
        try {
          parsed[k] = JSON.parse(sec[k]);
          cache[k] = sec[k];
        } catch {
          bad.push(k);
        }
      }
      return { state: join(parsed), raw: JSON.stringify(sec), legacy: false, bad };
    },
    // Writes only the sections whose serialisation changed. Returns the list
    // of written section names (useful for tests and diagnostics).
    save(state) {
      const parts = split(state);
      const changed = {};
      for (const k of ["meta", ...SECTIONS]) {
        if (parts[k] === undefined) {
          if (cache[k] !== undefined) {
            changed[k] = null;
          }
          continue;
        }
        const text = JSON.stringify(parts[k]);
        if (cache[k] !== text) {
          changed[k] = text;
        }
      }
      const names = Object.keys(changed);
      if (names.length) {
        // A partial write (e.g. storage quota) must not poison the next diff.
        try { backend.saveSections(changed); }
        catch (error) {
          for (const k of names) cache[k] = null; // unknown: retry even a deletion or revert
          throw error;
        }
        for (const k of names) {
          if (changed[k] === null) delete cache[k];
          else cache[k] = changed[k];
        }
      }
      if (legacyPending) {
        backend.clearLegacy();
        legacyPending = false;
      }
      return names;
    },
    // Fresh read straight from the backend (used by tests and backups).
    peek() {
      const sec = backend.loadSections();
      const parsed = {};
      for (const [k, v] of Object.entries(sec)) parsed[k] = JSON.parse(v);
      return join(parsed);
    },
    saveRecovery: (t) => backend.saveRecovery(t),
    // Everything stored, as text, for the recovery copy when even load() failed.
    rawDump() {
      try {
        const legacy = backend.loadLegacy();
        if (legacy) return legacy;
      } catch {}
      try {
        return JSON.stringify(backend.loadSections());
      } catch {
        return "";
      }
    },
    get legacyPending() {
      return legacyPending;
    },
  };
}
