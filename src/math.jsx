import React from "react";
import MarkdownIt from "markdown-it";
import katex from "katex";
import { plainMath } from "./math-text.mjs";
const md = new MarkdownIt({ html: false, breaks: true, linkify: false });
function splitTopLevelQuad(inner) {
  if (!inner.includes("\\quad") && !inner.includes("\\qquad")) return [inner];
  if (inner.includes("\\begin{")) return [inner];
  const parts = [];
  let depth = 0,
    cur = "";
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === "{" && inner[i - 1] !== "\\") depth++;
    else if (ch === "}" && inner[i - 1] !== "\\") depth = Math.max(0, depth - 1);
    if (depth === 0) {
      const m = inner.slice(i).match(/^(?:,\s*)?\\q?quad\s*/);
      if (m) {
        if (cur.trim()) parts.push(cur.trim());
        cur = "";
        i += m[0].length - 1;
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts.length > 1 ? parts : [inner];
}
function renderFormula(source, displayMode, fallback) {
  try {
    // One visual tree, not two separately selectable HTML/MathML copies.
    const visual = katex.renderToString(source, {
      displayMode,
      throwOnError: false,
      strict: "ignore",
      trust: false,
      output: "html",
    });
    return `<span class="math-formula ${displayMode ? "math-block" : "math-inline"}" role="math" aria-label="${md.utils.escapeHtml(plainMath(source))}" data-tex="${md.utils.escapeHtml(source)}">${visual}</span>`;
  } catch {
    return md.utils.escapeHtml(fallback);
  }
}
export function html(text = "") {
  let s = String(text)
    .replace(/\{gap\}/g, "□")
    .replace(/⟦\d+\|([\s\S]*?)⟧/g, "$1");
  const tokens = [];
  s = s.replace(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g, (full, block, inline) => {
    if (block !== undefined) {
      const id = tokens.length;
      tokens.push(renderFormula(block, true, full));
      return `MATHPLACEHOLDER${id}END`;
    }
    const parts = splitTopLevelQuad(inline);
    return parts
      .map((part) => {
        const id = tokens.length;
        tokens.push(renderFormula(part, false, `$${part}$`));
        return `MATHPLACEHOLDER${id}END`;
      })
      .join(", ");
  });
  let out = md.render(s);
  return out.replace(
    /MATHPLACEHOLDER(\d+)END/g,
    (_, n) => tokens[Number(n)] || "",
  );
}
function copyMath(event) {
  if (
    event.defaultPrevented ||
    !event.clipboardData ||
    /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || "")
  )
    return;
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return;
  const range = selection.getRangeAt(0).cloneRange();
  const enclosing = (n) =>
    (n.nodeType === 1 ? n : n.parentElement)?.closest?.(".math-formula");
  const start = enclosing(range.startContainer),
    end = enclosing(range.endContainer);
  // A formula is copied as one mathematical expression, including a selection
  // that began on a subscript or ended inside a fraction.
  if (start) range.setStartBefore(start);
  if (end) range.setEndAfter(end);
  const fragment = range.cloneContents(),
    formulas = fragment.querySelectorAll(".math-formula");
  if (!formulas.length) return;
  for (const formula of formulas)
    formula.replaceWith(
      document.createTextNode(plainMath(formula.dataset.tex)),
    );
  function text(node) {
    if (node.nodeType === 3) return node.data;
    if (node.nodeType !== 1 && node.nodeType !== 11) return "";
    if (node.nodeType === 1 && /^(SCRIPT|STYLE|NOSCRIPT)$/.test(node.tagName))
      return "";
    if (node.nodeType === 1 && node.tagName === "BR") return "\n";
    const value = Array.from(node.childNodes, text).join("");
    return (
      value +
      (node.nodeType === 1 &&
      /^(P|DIV|LI|UL|OL|SECTION|H[1-6]|TR)$/.test(node.tagName)
        ? "\n"
        : "")
    );
  }
  event.clipboardData.setData(
    "text/plain",
    text(fragment)
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
  event.preventDefault();
}
if (typeof document !== "undefined")
  document.addEventListener("copy", copyMath);
export function MathText({ content = "", className = "" }) {
  return (
    <div
      className={"prose " + className}
      dangerouslySetInnerHTML={{ __html: html(content) }}
    />
  );
}
