import React, { useState } from "react";
import { MathText } from "../math.jsx";
import { reference } from "./constants.jsx";
import { EGE_REF_SECTIONS } from "./ege-reference-data.js";
import { Icon } from "./primitives.jsx";

export function EgeRefSheet({ initialTab = "tables", onClose }) {
  const [tab, setTab] = useState(initialTab);
  const [section, setSection] = useState("all");
  const shown = section === "all"
    ? EGE_REF_SECTIONS
    : EGE_REF_SECTIONS.filter((sec) => sec.id === section);

  return (
    <div className="ref-sheet-wrap">
      <div className="tabs ref-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "tables"}
          className={tab === "tables" ? "selected" : ""}
          onClick={() => setTab("tables")}
        >
          Справочные материалы
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "formulas"}
          className={tab === "formulas" ? "selected" : ""}
          onClick={() => setTab("formulas")}
        >
          Формулы
        </button>
      </div>

      {tab === "tables" ? (
        <>
          <div className="ref-chips" role="group" aria-label="Разделы таблиц">
            <button
              type="button"
              className={"ref-chip-btn " + (section === "all" ? "selected" : "")}
              onClick={() => setSection("all")}
            >
              Все
            </button>
            {EGE_REF_SECTIONS.map((sec) => (
              <button
                type="button"
                key={sec.id}
                className={"ref-chip-btn " + (section === sec.id ? "selected" : "")}
                onClick={() => setSection(sec.id)}
              >
                {sec.chip}
              </button>
            ))}
          </div>

          <div className="ref-sections">
            {shown.map((sec) => (
              <section key={sec.id} className="ref-sec">
                <h3><MathText content={sec.title} /></h3>
                {sec.kind === "table" ? (
                  <table className="ref-table">
                    <thead>
                      <tr>
                        {sec.headers.map((h) => <th key={h}>{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {sec.rows.map((row) => (
                        <tr key={row[0]}>
                          <td>{row[0]}</td>
                          <td><strong>{row[1]}</strong></td>
                          <td className="ref-val"><MathText content={row[2]} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <dl className="ref-kv">
                    {sec.rows.map(([k, v]) => (
                      <div key={k} className="ref-kv-row">
                        <dt><MathText content={k} /></dt>
                        <dd><MathText content={v} /></dd>
                      </div>
                    ))}
                  </dl>
                )}
                {sec.note && (
                  <p className="ref-note small muted"><MathText content={sec.note} /></p>
                )}
              </section>
            ))}
          </div>
        </>
      ) : (
        <div className="reference-list">
          {reference.map((sec) => (
            <section key={sec.title}>
              <h3>{sec.title}</h3>
              <div className="reference-chips-wrap">
                {sec.formulas.map((form, idx) => (
                  <div key={idx} className="reference-chip">
                    <MathText content={form} />
                  </div>
                ))}
              </div>
              {sec.note && (
                <div className="reference-note small muted" style={{ marginTop: "10px", lineHeight: "1.45" }}>
                  <MathText content={sec.note} />
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export function openRefModal(setModal, initialTab = "tables") {
  setModal({
    title: "Справочные материалы ЕГЭ",
    wide: true,
    body: <EgeRefSheet initialTab={initialTab} />,
  });
}

export function RefQuickButton({ onClick, compact = false }) {
  return (
    <button
      type="button"
      className={compact ? "ref-topbar-btn" : "secondary ref-inline-btn"}
      onClick={onClick}
      aria-label="Справочные материалы ЕГЭ"
    >
      <Icon name="book" size={16} />
      <span>Справочные материалы</span>
    </button>
  );
}
