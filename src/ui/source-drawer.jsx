import React from "react";
import { MathText } from "../math.jsx";
import { Icon } from "./primitives.jsx";

const KIND_LABELS = {
  fipi_demo_2027: "ФИПИ · 2027",
  fipi_demo_2025: "ФИПИ · 2025",
  sdamgia: "Решу ЕГЭ",
};

export function SourceDrawer({ source, question, twin }) {
  const info = (twin ? question.walkthrough?.twin?.source : question.source) || source;
  if (!info) return null;
  const label = KIND_LABELS[info.kind] || "Источник";
  const url = info.url || info.spec_url;
  const shortUrl = url ? url.replace(/^https?:\/\//, "") : "";
  return (
    <details className="source-drawer">
      <summary className="source-drawer-summary">
        <Icon name="book" size={15} />
        <span className="source-summary-text">{info.short_title || label}</span>
        <span className="source-drawer-arrow" aria-hidden="true"><Icon name="chevron-down" size={14} /></span>
      </summary>
      <div className="source-drawer-content">
        {info.scope && <div className="source-direct-hint">{info.scope}</div>}
        {url && (
          <div style={{ overflowWrap: "anywhere", userSelect: "text", fontSize: "0.85rem" }}>
            <a href={url} target="_blank" rel="noopener noreferrer">{shortUrl}</a>
          </div>
        )}
      </div>
    </details>
  );
}

export function CriteriaRubric({ criteria, score, onSelectScore }) {
  if (!criteria) return null;
  return (
    <div className="criteria-rubric-card" style={{ marginTop: "14px", border: "1px solid #cbd5e1", borderRadius: "10px", padding: "12px 14px", background: "var(--card-bg, #ffffff)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <span className="eyebrow" style={{ color: "#2563eb", fontWeight: "700" }}>ЕГЭ · КРИТЕРИИ ОЦЕНИВАНИЯ</span>
        <span className="badge outline" style={{ fontWeight: "700" }}>макс. {criteria.maxScore} б.</span>
      </div>
      <p className="small muted" style={{ marginTop: 0, marginBottom: "12px", lineHeight: 1.4 }}>{criteria.description}</p>
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {criteria.rubric.map((r) => {
          const isSelected = score === r.score;
          return (
            <button
              type="button"
              key={r.score}
              className="rubric-option"
              aria-pressed={isSelected}
              disabled={!onSelectScore}
              onClick={() => onSelectScore && onSelectScore(r.score)}
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                font: "inherit",
                color: "inherit",
                border: isSelected ? "2px solid #2563eb" : "1px solid #e2e8f0",
                borderRadius: "8px",
                padding: "8px 12px",
                background: isSelected ? "rgba(37,99,235,0.08)" : "#f8fafc",
                cursor: onSelectScore ? "pointer" : "default",
                transition: "all 0.15s ease"
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <span className={`badge ${isSelected ? "primary" : "outline"}`} style={{ fontWeight: "700" }}>
                  {r.label}
                </span>
                <strong style={{ fontSize: "13px", color: isSelected ? "#1d4ed8" : "#0f172a" }}>{r.title}</strong>
              </span>
              <span className="small muted" style={{ display: "block", margin: 0, lineHeight: 1.4, fontSize: "12px" }}>{r.desc}</span>
            </button>
          );
        })}
      </div>
      {score !== undefined && score !== null && (
        <div style={{ marginTop: "12px", paddingTop: "8px", borderTop: "1px dashed #cbd5e1", fontSize: "13px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Твоя оценка: <strong>{score} из {criteria.maxScore} б.</strong></span>
          <button
            type="button"
            className="text-link small"
            onClick={() => onSelectScore && onSelectScore(undefined)}
            style={{ padding: 0, fontSize: "12px" }}
          >
            Сбросить оценку
          </button>
        </div>
      )}
    </div>
  );
}



