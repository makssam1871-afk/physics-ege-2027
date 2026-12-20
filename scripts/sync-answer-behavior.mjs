import fs from "node:fs";
import { checkFinal } from "../src/logic.mjs";

const qs = JSON.parse(
  fs.readFileSync(new URL("../source-data/questions.json", import.meta.url))
);

function makeProbes(q, variant) {
  const ans = String(
    variant === "twin"
      ? (q.walkthrough?.twin?.answer ?? q.correct_answer)
      : q.correct_answer
  ).trim();

  const probes = [];

  // 1. Exact answer
  probes.push({ value: ans, ok: checkFinal(q, variant, ans) });

  // 2. Empty string
  probes.push({ value: "", ok: checkFinal(q, variant, "") });

  // 3. Letters
  probes.push({ value: "abc", ok: checkFinal(q, variant, "abc") });

  // 4. Large number
  probes.push({ value: "9999999", ok: checkFinal(q, variant, "9999999") });

  // 5. Zero (unless answer is 0)
  if (ans !== "0") {
    probes.push({ value: "0", ok: checkFinal(q, variant, "0") });
  }

  // 6. Whitespace padded
  const padded = ` ${ans} `;
  probes.push({ value: padded, ok: checkFinal(q, variant, padded) });

  // 7. Check numeric variations
  const num = parseFloat(ans.replace(",", "."));
  if (!Number.isNaN(num) && /^-?\d+(?:[.,]\d+)?$/.test(ans)) {
    // Slight variation within 1% tolerance
    const delta = num !== 0 ? num * 0.005 : 0.001;
    const closeVal = String(Number((num + delta).toFixed(4))).replace(".", ",");
    probes.push({ value: closeVal, ok: checkFinal(q, variant, closeVal) });

    // Deviation outside tolerance (e.g. +20% and -20%)
    const highVal = String(Number((num * 1.2).toFixed(4))).replace(".", ",");
    const lowVal = String(Number((num * 0.8).toFixed(4))).replace(".", ",");
    if (highVal !== ans) {
      probes.push({ value: highVal, ok: checkFinal(q, variant, highVal) });
    }
    if (lowVal !== ans) {
      probes.push({ value: lowVal, ok: checkFinal(q, variant, lowVal) });
    }
  } else {
    // Non-numeric or compound like digits / words
    // Reversed
    const rev = ans.split("").reverse().join("");
    if (rev !== ans) {
      probes.push({ value: rev, ok: checkFinal(q, variant, rev) });
    }
    // With dot instead of comma
    if (ans.includes(",")) {
      const dot = ans.replace(",", ".");
      probes.push({ value: dot, ok: checkFinal(q, variant, dot) });
    }
  }

  return probes;
}

const behavior = [];
for (const q of qs) {
  for (const variant of ["main", "twin"]) {
    behavior.push({
      id: q.id,
      variant,
      probes: makeProbes(q, variant)
    });
  }
}

fs.writeFileSync(
  new URL("../qa/answer-behavior.json", import.meta.url),
  JSON.stringify(behavior, null, 2) + "\n"
);

console.log(`Successfully generated ${behavior.length} rows in qa/answer-behavior.json!`);
