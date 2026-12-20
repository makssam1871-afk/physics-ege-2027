// A compact, linear alternative for copying and accessible labels.
// Visual typesetting is still performed by KaTeX, never by this converter.
const symbols = {
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  epsilon: "ε",
  varepsilon: "ε",
  zeta: "ζ",
  eta: "η",
  theta: "θ",
  vartheta: "ϑ",
  iota: "ι",
  kappa: "κ",
  varkappa: "ϰ",
  lambda: "λ",
  mu: "μ",
  nu: "ν",
  xi: "ξ",
  pi: "π",
  rho: "ρ",
  varrho: "ϱ",
  sigma: "σ",
  varsigma: "ς",
  tau: "τ",
  upsilon: "υ",
  phi: "φ",
  varphi: "φ",
  chi: "χ",
  psi: "ψ",
  omega: "ω",
  Gamma: "Γ",
  Delta: "Δ",
  Theta: "Θ",
  Lambda: "Λ",
  Xi: "Ξ",
  Pi: "Π",
  Sigma: "Σ",
  Upsilon: "Υ",
  Phi: "Φ",
  Psi: "Ψ",
  Omega: "Ω",
  cdot: "·",
  times: "×",
  div: "÷",
  pm: "±",
  mp: "∓",
  approx: "≈",
  simeq: "≃",
  cong: "≅",
  sim: "∼",
  propto: "∝",
  ne: "≠",
  neq: "≠",
  le: "≤",
  leq: "≤",
  ge: "≥",
  geq: "≥",
  equiv: "≡",
  infty: "∞",
  to: "→",
  rightarrow: "→",
  longrightarrow: "→",
  leftarrow: "←",
  longleftarrow: "←",
  Rightarrow: "⇒",
  implies: "⇒",
  iff: "⇔",
  leftrightarrow: "↔",
  partial: "∂",
  nabla: "∇",
  sum: "∑",
  prod: "∏",
  int: "∫",
  oint: "∮",
  ell: "ℓ",
  hbar: "ℏ",
  circ: "°",
  percent: "%",
  perp: "⊥",
  parallel: "∥",
  sin: "sin",
  cos: "cos",
  tan: "tan",
  tg: "tg",
  cot: "cot",
  ctg: "ctg",
  arcsin: "arcsin",
  arccos: "arccos",
  arctg: "arctg",
  ln: "ln",
  log: "log",
  exp: "exp",
  max: "max",
  min: "min",
  const: "const",
  quad: " ",
  qquad: " ",
  space: " ",
  colon: ":",
  ldots: "…",
  dots: "…",
};
const styled = new Set([
  "text",
  "textrm",
  "textnormal",
  "textbf",
  "textit",
  "mathrm",
  "mathit",
  "mathbf",
  "mathcal",
  "mathbb",
  "mathsf",
  "mathtt",
  "operatorname",
  "mathnormal",
  "boldsymbol",
  "bm",
]);
const delimiters = new Set([
  "left",
  "right",
  "big",
  "Big",
  "bigg",
  "Bigg",
  "displaystyle",
  "textstyle",
  "limits",
  "nolimits",
]);
export function plainMath(source = "") {
  const s = String(source);
  let i = 0;
  function group() {
    while (/\s/.test(s[i] || "") && i < s.length) i++;
    if (s[i] === "{") {
      i++;
      return read("}");
    }
    return atom();
  }
  function atom() {
    const c = s[i++];
    if (c === undefined) return "";
    if (c === "{") return read("}");
    if (c === "_" || c === "^") {
      const body = group();
      return c === "_"
        ? "_" + body
        : body.length === 1
          ? "^" + body
          : "^(" + body + ")";
    }
    if (c !== "\\") return c;
    const match = s.slice(i).match(/^[A-Za-z]+/);
    if (!match) {
      const c = s[i++] || "";
      return /[,;: !\\]/.test(c) ? " " : c;
    }
    const command = match[0];
    i += command.length;
    if (styled.has(command)) return group();
    if (delimiters.has(command)) return "";
    if (["frac", "dfrac", "tfrac"].includes(command)) {
      const a = group(),
        b = group();
      return "(" + a + ")/(" + b + ")";
    }
    if (command === "sqrt") {
      let degree = "";
      while (/\s/.test(s[i] || "") && i < s.length) i++;
      if (s[i] === "[") {
        i++;
        degree = read("]");
      }
      return degree + "√(" + group() + ")";
    }
    if (
      [
        "vec",
        "overrightarrow",
        "hat",
        "bar",
        "overline",
        "dot",
        "ddot",
      ].includes(command)
    ) {
      const body = group();
      return (
        {
          vec: "vec",
          overrightarrow: "vec",
          hat: "hat",
          bar: "bar",
          overline: "bar",
          dot: "dot",
          ddot: "ddot",
        }[command] +
        "(" +
        body +
        ")"
      );
    }
    return symbols[command] ?? "\\" + command;
  }
  function read(end) {
    let result = "";
    while (i < s.length) {
      if (end && s[i] === end) {
        i++;
        break;
      }
      result += atom();
    }
    return result;
  }
  return read().replace(/\s+/g, " ").trim();
}
