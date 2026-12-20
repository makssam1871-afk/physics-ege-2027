"""Independent XML, security and label checks for all inline vector SVGs in 2027.2."""
from pathlib import Path
import json
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
QUESTIONS_PATH = ROOT / "source-data" / "questions.json"
REPORT_PATH = ROOT / "qa" / "vector-facts-report.json"

qs = json.loads(QUESTIONS_PATH.read_text(encoding="utf-8"))
by_id = {q["id"]: q for q in qs}
checks = []


def parse_svg(svg_text: str, label: str):
    e = ET.fromstring(svg_text)
    assert e.tag == "{http://www.w3.org/2000/svg}svg", label
    vb = [float(v) for v in re.split(r"[\s,]+", (e.get("viewBox") or "").strip()) if v]
    assert len(vb) == 4 and vb[2] > 0 and vb[3] > 0, (label, vb)
    return e, vb


def svg_text(elem) -> str:
    return " ".join("".join(elem.itertext()).split())


total_inline = 0
for q in qs:
    for variant, node in [("main", q), ("twin", (q.get("walkthrough") or {}).get("twin") or {})]:
        fig = node.get("figure") or {}
        if fig.get("kind") == "svg":
            total_inline += 1
            raw = fig.get("svg", "")
            parse_svg(raw, f"Q#{q['id']}:{variant}")
            assert not re.search(r"<(?:image|script|foreignObject)\b|решуегэ", raw, re.I), (q["id"], variant)
            assert "\u20d7" not in raw, f"Forbidden combining arrow U+20D7 in Q#{q['id']}:{variant}"
            assert "\u2130" not in raw, f"Forbidden script-E U+2130 in Q#{q['id']}:{variant}"
            assert "\u0301" not in raw, f"Forbidden combining acute U+0301 in Q#{q['id']}:{variant}"
    assert "\u0301" not in str(q.get("content", "")), f"Forbidden U+0301 in content Q#{q['id']}"

assert total_inline == 26, f"Expected 26 inline SVGs, found {total_inline}"
checks.append(f"all {total_inline} inline SVGs valid XML with viewBox, zero external/raster tags, zero U+20D7/U+2130/U+0301")

for qid, tokens in [
    (2701, ["−4", "6", "8", "м/с"]),
    (2704, ["0,5 кг", "0,2 кг", "15 см"]),
    (2711, ["1 Ом", "2 Ом", "3 Ом", "2,4 В"]),
    (2713, ["70°", "10°"]),
    (2719, ["0–3 В", "3В"]),
    (2721, ["V", "A", "D", "K"]),
    (2723, ["300", "600", "900"]),
    (2725, ["K", "L", "M", "N", "B"]),
    (2726, ["A", "B", "2mu", "α"]),
    (27263, ["l1−Δl", "l2+Δl"]),
]:
    txt = svg_text(parse_svg(by_id[qid]["figure"]["svg"], f"Q#{qid}")[0])
    compact = re.sub(r"\s+", "", txt)
    for tok in tokens:
        assert tok in txt or re.sub(r"\s+", "", tok) in compact, (qid, tok, txt)
    checks.append(f"Q#{qid}: verified SVG labels ({', '.join(tokens)})")

REPORT_PATH.write_text(
    json.dumps({"passed": True, "version": "2027.2.1", "inline_svg_count": total_inline, "checks": checks}, ensure_ascii=False, indent=2) + "\n",
    encoding="utf-8",
)
print("VECTOR FACTS PASS:", len(checks), "checks across", total_inline, "inline SVGs")
