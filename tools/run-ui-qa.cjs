#!/usr/bin/env node
// Runs every Playwright UI check against the freshly built web/ bundle.
// Starts its own static server on 127.0.0.1:8765, finds a Chromium binary
// (CHROMIUM_PATH, `chromium` in PATH, or the Playwright cache) and exposes it
// as `chromium` in PATH for the QA scripts. Exit code != 0 if any check fails.
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawnSync, execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const WEB = process.env.UI_QA_WEB || path.join(ROOT, "web");
const PORT = 8765;
const SUITES = (process.env.UI_QA_SUITES || [
  "qa.cjs",
  "qa-exam.cjs",
  "qa-storage.cjs",
  "qa-part2-selfcheck.cjs",
  "qa-generated.cjs",
  "qa-controls.cjs",
  "qa-edges.cjs",
  "qa-review.cjs",
  "qa-redesign.cjs",
  "qa-drag.cjs",
  "qa-math.cjs", "qa-illustrations.cjs", "qa-restored-solutions.cjs",
  "qa-live.cjs", "qa-pendulum.cjs", "qa-v3.cjs",
].join(",")).split(",").map((s) => s.trim()).filter(Boolean);

function findChromium() {
  if (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH)) return process.env.CHROMIUM_PATH;
  try {
    const p = execSync("command -v chromium", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    if (p) return p;
  } catch {}
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), ".cache", "ms-playwright");
  if (fs.existsSync(cache)) {
    const dirs = fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse();
    for (const d of dirs) {
      for (const rel of ["chrome-linux64/chrome", "chrome-linux/chrome", "chrome-mac/Chromium.app/Contents/MacOS/Chromium"]) {
        const p = path.join(cache, d, rel);
        if (fs.existsSync(p)) return p;
      }
    }
  }
  return null;
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".woff2": "font/woff2" };
function serve() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const f = path.join(WEB, p);
      if (!f.startsWith(WEB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(res);
    });
    srv.on("error", reject);
    srv.listen(PORT, "127.0.0.1", () => resolve(srv));
  });
}

(async () => {
  if (!fs.existsSync(path.join(WEB, "app.js"))) { console.error("web/app.js missing — run the build first"); process.exit(1); }
  const chrome = findChromium();
  if (!chrome) {
    console.error("UI QA: Chromium not found. Set CHROMIUM_PATH or run `npx playwright install chromium`.");
    process.exit(process.env.UI_QA_OPTIONAL ? 0 : 1);
  }
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "qa-bin-"));
  fs.symlinkSync(chrome, path.join(bin, "chromium"));
  const env = { ...process.env, PATH: bin + path.delimiter + process.env.PATH, CHROMIUM_PATH: chrome };
  const srv = await serve();
  const results = [];
  for (const s of SUITES) {
    const file = path.join(ROOT, s);
    if (!fs.existsSync(file)) { results.push({ suite: s, ok: false, ms: 0, tail: "missing file" }); continue; }
    const t0 = Date.now();
    // run asynchronously so that our in-process static server keeps answering
    const r = await new Promise((resolve) => {
      const { spawn } = require("child_process");
      const c = spawn(process.execPath, [file], { cwd: ROOT, env });
      let out = "";
      c.stdout.on("data", (d) => (out += d));
      c.stderr.on("data", (d) => (out += d));
      const timer = setTimeout(() => c.kill("SIGKILL"), Number(process.env.UI_QA_TIMEOUT_MS || 600000));
      c.on("close", (code) => { clearTimeout(timer); resolve({ code, out }); });
    });
    const ok = r.code === 0;
    const tail = r.out.trim().split("\n").slice(process.env.UI_QA_VERBOSE ? -60 : -4).join("\n");
    results.push({ suite: s, ok, ms: Date.now() - t0, tail });
    console.log(`${ok ? "PASS" : "FAIL"} ${s} (${((Date.now() - t0) / 1000).toFixed(1)} s)\n  ${tail.replace(/\n/g, "\n  ")}`);
  }
  srv.close();
  fs.mkdirSync(path.join(ROOT, "qa"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "qa", "ui-suite-report.json"), JSON.stringify({ at: new Date().toISOString(), chromium: chrome, results }, null, 2));
  const failed = results.filter((r) => !r.ok);
  console.log(`UI QA: ${results.length - failed.length}/${results.length} suites passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
