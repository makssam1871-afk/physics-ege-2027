"""Validate the 85-question EGE 2025 physics bank, inline SVGs (main + twin), and media assets."""
from pathlib import Path
import json
import re
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
qs = json.loads((root / "source-data/questions.json").read_text(encoding="utf-8"))
cov = json.loads((root / "source-data/coverage.json").read_text(encoding="utf-8"))

assert len(qs) > 0, "questions.json is empty"
seen_ids = set()
svg_count = 0
img_count = 0


def check_figure(fig, label):
    global svg_count, img_count
    if not fig or fig.get("kind") == "none":
        return
    if fig.get("kind") == "svg":
        svg = fig.get("svg", "")
        svg_count += 1
        e = ET.fromstring(svg)
        assert e.tag == "{http://www.w3.org/2000/svg}svg" and e.get("viewBox"), f"Invalid SVG on {label}"
        assert not re.search(r"<(?:image|script|foreignObject)\b|\bon\w+\s*=|data:image", svg, re.I), f"Unsafe SVG on {label}"
        for node in e.iter():
            for k, val in node.attrib.items():
                if k.endswith("href"):
                    assert val.startswith("#"), f"External href in SVG on {label}: {val}"
    elif fig.get("kind") == "image":
        src = fig.get("src", "")
        img_count += 1
        assert src.startswith("assets/media/"), f"Unexpected image path on {label}: {src}"
        assert (root / "web" / src).is_file(), f"Missing image file for {label}: {src}"
        alt = fig.get("alt", "")
        assert "Решу ЕГЭ" not in alt, f"Forbidden alt reference on {label}"


for q in qs:
    qid = q["id"]
    assert qid not in seen_ids, f"Duplicate id {qid}"
    seen_ids.add(qid)
    assert 1 <= q["task_number"] <= 26, f"Invalid task_number on Q#{qid}: {q['task_number']}"
    assert q.get("correct_answer") is not None, f"Missing correct_answer on Q#{qid}"
    assert q.get("walkthrough") and isinstance(q["walkthrough"].get("steps"), list), f"Missing walkthrough on Q#{qid}"
    check_figure(q.get("figure"), f"Q#{qid}")
    twin = q.get("walkthrough", {}).get("twin")
    if isinstance(twin, dict):
        check_figure(twin.get("figure"), f"Q#{qid}:twin")

cov_ids = {qid for t in cov for qid in t["question_ids"]}
assert cov_ids == seen_ids, f"Coverage mismatch: missing={seen_ids - cov_ids}, extra={cov_ids - seen_ids}"

print(f"PASS: {len(qs)} questions, {svg_count} inline SVGs (main+twin), {img_count} media images, coverage.json 100% synced")
