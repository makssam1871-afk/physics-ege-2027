const path = require("path");
const fs = require("fs");
const os = require("os");

const ROOT = path.resolve(__dirname);
const TMP = path.join(process.env.TMPDIR || os.tmpdir(), "build-physics");
const HOME_NM = path.join(os.homedir(), "node_modules");

console.log("Preparing build directory...");
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });

fs.cpSync(path.join(ROOT, "src"), path.join(TMP, "src"), { recursive: true });
fs.cpSync(path.join(ROOT, "source-data"), path.join(TMP, "source-data"), { recursive: true });
fs.mkdirSync(path.join(TMP, "web"), { recursive: true });

process.chdir(TMP);

let esbuild;
try {
  esbuild = require("esbuild");
} catch {
  esbuild = require(path.join(HOME_NM, "esbuild"));
}
console.log("Bundling with esbuild in " + process.cwd() + "...");

esbuild.buildSync({
  entryPoints: [path.join(TMP, "src/app.jsx")],
  outfile: path.join(TMP, "web/app.js"),
  bundle: true,
  minify: true,
  format: "iife",
  target: ["chrome80"],
  define: { "process.env.NODE_ENV": '"production"' },
  nodePaths: [
    path.join(ROOT, "node_modules"),
    HOME_NM,
    ...(process.env.NODE_PATH ? process.env.NODE_PATH.split(path.delimiter) : []),
  ],
  charset: "utf8",
  legalComments: "eof"
});

fs.copyFileSync(path.join(TMP, "web/app.js"), path.join(ROOT, "web/app.js"));
console.log("Web bundle successfully built: " + path.join(ROOT, "web/app.js"));
