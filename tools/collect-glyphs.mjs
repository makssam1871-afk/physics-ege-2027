// Collects every character the built app can display, so that fonts can be
// subset to exactly that set (tools/subset-fonts.py) and the build can verify
// that no glyph is missing (tools/subset-fonts.py --check).
//
// Sources: every string literal of the built bundle web/app.js (it contains the
// whole task bank, labs, reference and UI texts), index.html and style.css.
// String literals containing TeX ($...$) are rendered with the app's own
// KaTeX pipeline (src/math.jsx) and the rendered text is added too, because
// KaTeX substitutes characters (e.g. "-" -> "−", "\cdot" -> "⋅").
// A safety margin (ASCII, Greek, common math symbols, Cyrillic) is always kept.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
let esbuild;
try { esbuild = require("esbuild"); } catch { esbuild = require(path.join(os.homedir(), "node_modules", "esbuild")); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "glyphs-"));
const entry = path.join(tmp, "entry.jsx");
fs.writeFileSync(entry, `export { html } from ${JSON.stringify(path.join(ROOT, "src/math.jsx"))};`);
const out = path.join(tmp, "math.cjs");
esbuild.buildSync({
  entryPoints: [entry], outfile: out, bundle: true, platform: "node", format: "cjs",
  nodePaths: [path.join(ROOT, "node_modules"), path.join(os.homedir(), "node_modules")],
  logLevel: "error",
});
const { html } = require(out);

// Our own sources only (vendor code such as KaTeX/React contains Unicode
// tables that are never displayed).
const literals = [];
const srcDir = path.join(ROOT, "src");
const srcTexts = [];
const scanSrc = (dir) => {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) scanSrc(full);
    else if (/\.(jsx?|mjs)$/.test(ent.name)) {
      const text = fs.readFileSync(full, "utf8");
      srcTexts.push(text);
      const re = /"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g;
      for (const m of text.matchAll(re)) {
        const raw = m[1] ?? m[2] ?? m[3] ?? "";
        if (!raw.includes("$")) continue;
        try { literals.push(JSON.parse('"' + raw.replace(/\\'/g, "'").replace(/\\`/g, "`").replace(/(^|[^\\])"/g, '$1\\"') + '"')); }
        catch { literals.push(raw.replace(/\\\\/g, "\\")); }
      }
    }
  }
};
scanSrc(srcDir);
const walk = (o) => {
  if (typeof o === "string") literals.push(o);
  else if (Array.isArray(o)) o.forEach(walk);
  else if (o && typeof o === "object") Object.values(o).forEach(walk);
};
for (const f of fs.readdirSync(path.join(ROOT, "source-data"))) {
  if (!f.endsWith(".json")) continue;
  if (!new RegExp(f.replace(".", "\\.")).test(srcTexts.join("\n"))) continue; // only data the app imports
  walk(JSON.parse(fs.readFileSync(path.join(ROOT, "source-data", f), "utf8")));
}
// Generated tasks (new numbers on every visit) are rendered too.
try {
  const gen = await import(path.join(ROOT, "src", "generators.mjs"));
  for (const t of gen.sampleAll?.(40) || []) walk(t);
} catch (e) { console.warn("generators not sampled:", e.message); }
const chars = new Set();
const add = (s) => { for (const ch of s) chars.add(ch); };
const decode = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'");
let rendered = 0;
for (const t of srcTexts) add(t);
for (const t of literals) {
  if (/<svg/.test(t)) { add(t.replace(/<[^>]+>/g, "")); continue; }
  add(t);
  if (t.includes("$")) {
    try { add(decode(html(t).replace(/<[^>]+>/g, ""))); rendered++; } catch {}
  }
}
add(fs.readFileSync(path.join(ROOT, "web/index.html"), "utf8"));
add(fs.readFileSync(path.join(ROOT, "web/style.css"), "utf8"));
// safety margin
const range = (a, b) => { for (let c = a; c <= b; c++) chars.add(String.fromCodePoint(c)); };
range(0x20, 0x7e); range(0xa0, 0xff); range(0x391, 0x3c9); range(0x400, 0x45f);
add("−×·⋅±∓≤≥≠≈∼∝→←↔⇒⇐⇔↑↓∞∑∏∫√∂∆∇′″°…—–«»„“”‘’№₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ₓᵢ⊗⊙⟦⟧□✓✗•");
chars.delete("\n"); chars.delete("\r"); chars.delete("\t");
const list = [...chars].sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
const dest = process.argv[2] || path.join(ROOT, "qa", "glyphs.json");
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify({ count: list.length, literals: literals.length, renderedTex: rendered, chars: list.join("") }, null, 1));
console.log(`glyphs: ${list.length} characters from ${literals.length} literals (${rendered} with TeX) -> ${path.relative(ROOT, dest)}`);
