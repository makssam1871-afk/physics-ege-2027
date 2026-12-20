import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { plotSvg } from "../figure-svg.mjs";
import illustrationLabels from "../../source-data/diagram-labels.json";
import { IMAGES } from "./constants.jsx";
import { Icon } from "./primitives.jsx";

export function FigureZoomModal({ open, onClose, children, label }) {
  const [scale, setScale] = useState(1.5);
  const closeRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    setScale(1.5);
    const trigger = document.activeElement;
    closeRef.current?.focus({preventScroll:true});
    return () => trigger?.focus?.({preventScroll:true});
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add("modal-open");
    document.body.classList.add("modal-open");
    return () => {
      if (!document.querySelector(".modal-backdrop")) {
        document.documentElement.classList.remove("modal-open");
        document.body.classList.remove("modal-open");
      }
    };
  }, [open]);
  if (!open) return null;
  return (
    <div
      className="figure-zoom-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={label || "Увеличенный рисунок"}
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.68)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        zIndex: 1000,
      }}
    >
      <style>{`.figure-zoom-canvas svg{max-width:none!important;width:100%!important;height:auto!important;}`}</style>
      <div
        className="figure-zoom-dialog"
        onClick={(e) => e.stopPropagation()}
        style={{ width: "min(96vw, 860px)", maxHeight: "90vh", display: "flex", flexDirection: "column", gap: "10px" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <strong className="small" style={{color:"white"}}>{label || "Иллюстрация"}</strong>
          <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
            <button type="button" aria-label="Уменьшить масштаб рисунка" className="secondary" onClick={() => setScale((s) => Math.max(1, +(s - 0.5).toFixed(1)))}>−</button>
            <span className="small" style={{color:"white"}}>{Math.round(scale * 100)}%</span>
            <button type="button" aria-label="Увеличить масштаб рисунка" className="secondary" onClick={() => setScale((s) => Math.min(3, +(s + 0.5).toFixed(1)))}>+</button>
            <button type="button" className="secondary" onClick={() => setScale(1)}>По ширине</button>
            <button type="button" ref={closeRef} className="secondary figure-zoom-close" onClick={onClose}>Закрыть</button>
          </div>
        </div>
        <div className="figure-pan" style={{ overflow: "auto", maxHeight: "75vh", background: "#fff", borderRadius: "10px", padding: "8px" }}>
          <div className="figure-zoom-canvas" style={{ width: `${scale * 100}%`, minWidth: "100%", transition: "width 0.15s ease" }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
export function Illustration({src,alt}) {
  const [zoom, setZoom] = useState(false);
  return (
    <>
      <figure
        className="source-figure vector-figure" role="button" tabIndex={0}
          aria-label="Увеличить рисунок"
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.currentTarget.click(); } }}
        onClick={(e) => { e.currentTarget.focus({preventScroll:true}); setZoom(true); }}
        title="Нажмите, чтобы увеличить"
        style={{ cursor: "zoom-in" }}
      >
        <img src={src} alt={alt} />
      </figure>
      <FigureZoomModal open={zoom} onClose={() => setZoom(false)} label={alt}>
        <img src={src} alt={alt} style={{ width: "100%", height: "auto", display: "block" }} />
      </FigureZoomModal>
    </>
  );
}
export function Figure({figure,mediaId}) {
  const [zoom, setZoom] = useState(false);
  if(!figure && !mediaId)return null;
  if(figure?.kind==="none")return null;
  if(figure?.kind==="svg" && figure.svg){
    return (
      <>
        <figure
          className="source-figure vector-figure" role="button" tabIndex={0}
          aria-label="Увеличить рисунок"
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.currentTarget.click(); } }}
          onClick={(e) => { e.currentTarget.focus({preventScroll:true}); setZoom(true); }}
          title="Нажмите, чтобы увеличить"
          style={{ cursor: "zoom-in" }}
          dangerouslySetInnerHTML={{ __html: figure.svg }}
        />
        <FigureZoomModal open={zoom} onClose={() => setZoom(false)} label={figure.alt || "Схема к заданию"}>
          <div dangerouslySetInnerHTML={{ __html: figure.svg }} />
        </FigureZoomModal>
      </>
    );
  }
  if(figure?.kind==="image" && figure.src){
    return <Illustration src={figure.src} alt={figure.alt || "Иллюстрация к заданию"} />;
  }
  if(mediaId&&IMAGES[mediaId])return <Illustration key={mediaId} src={IMAGES[mediaId]} alt={illustrationLabels[mediaId]?.title||"Иллюстрация к заданию"}/>;
  if(figure?.kind!=="plot")return null;
  const svg=plotSvg(figure);
  return (
    <>
      <figure
        className="source-figure vector-figure" role="button" tabIndex={0}
          aria-label="Увеличить рисунок"
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.currentTarget.click(); } }}
        onClick={(e) => { e.currentTarget.focus({preventScroll:true}); setZoom(true); }}
        title="Нажмите, чтобы увеличить"
        style={{ cursor: "zoom-in" }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <FigureZoomModal open={zoom} onClose={() => setZoom(false)} label="График к заданию">
        <div dangerouslySetInnerHTML={{ __html: svg }} />
      </FigureZoomModal>
    </>
  );
}

