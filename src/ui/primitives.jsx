import React from "react";
import { MathText } from "../math.jsx";

export function Icon({ name = "arrow", size = 20, className = "", ...p }) {
  const paths = {
    home: "M5 12l-2 0l9 -9l9 9l-2 0 M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7 M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6",
    book: "M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0 M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0 M3 6l0 13 M12 6l0 13 M21 6l0 13",
    lab: "M6.1 15h11.8 M14 3v7l4.94 8.233a1 1 0 0 1 -.856 1.767h-12.168a1 1 0 0 1 -.856 -1.767l4.938 -8.233v-7 M9 3h6",
    chart: "M3 3v18h18 M20 18v3 M16 16v5 M12 13v8 M8 16v5",
    arrow: "M5 12l14 0 M13 18l6 -6 M13 6l6 6",
    back: "M5 12l14 0 M5 12l6 6 M5 12l6 -6",
    check: "M5 12l5 5l10 -10",
    search: "M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0 M21 21l-6 -6",
    settings: "M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065z M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0",
    close: "M18 6l-12 12 M6 6l12 12",
    download: "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2 M7 11l5 5l5 -5 M12 4l0 12",
    award: "M6 9a6 6 0 1 0 12 0a6 6 0 1 0 -12 0 M12 15l3.4 5.89l1.598 -3.233l3.598 .232l-3.4 -5.889 M6.802 12l-3.4 5.89l3.598 -.233l1.598 3.232l3.4 -5.889",
    clock: "M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0 M12 7v5l3 3",
    lock: "M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6z M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0 M8 11v-4a4 4 0 1 1 8 0v4",
    more: "M5 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0 M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0 M19 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
    note: "M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4 M13.5 6.5l4 4",
    tag: "M11 3l9 9a1.5 1.5 0 0 1 0 2l-6 6a1.5 1.5 0 0 1 -2 0l-9 -9v-4a4 4 0 0 1 4 -4h4z M9 9m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0",
    star: "M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873z",
    "star-filled": "M8.243 7.34l-6.38 .925l4.62 4.5l-1.09 6.35l5.7 -3l5.7 3l-1.09 -6.35l4.62 -4.5l-6.38 -.925l-2.85 -5.78z",
    "chevron-down": "M6 9l6 6l6 -6",
    "chevron-up": "M6 15l6 -6l6 6",
    refresh: "M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4 M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4",
    atom: "M12 12v.01 M19.071 4.929c-1.562 -1.562 -6 .337 -9.9 4.243c-3.905 3.905 -5.804 8.337 -4.242 9.9c1.562 1.561 6 -.338 9.9 -4.244c3.905 -3.905 5.804 -8.337 4.242 -9.9 M4.929 4.929c-1.562 1.562 .337 6 4.243 9.9c3.905 3.905 8.337 5.804 9.9 4.242c1.561 -1.562 -.338 -6 -4.244 -9.9c-3.905 -3.905 -8.337 -5.804 -9.9 -4.242",
    "atom-2": "M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M12 21l0 -9 M3 9l6 3 M21 9l-6 3 M8 3l4 9l4 -9 M16 21l-4 -9l-4 9",
    confucius: "M9 19l3 2v-18 M4 10l8 -2 M4 18l8 -10 M20 18l-8 -8l8 -4",
    tasks: "M3.5 5.5l1.5 1.5l2.5 -2.5 M3.5 11.5l1.5 1.5l2.5 -2.5 M3.5 17.5l1.5 1.5l2.5 -2.5 M11 6h9 M11 12h9 M11 18h9",
    external: "M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6 M11 13l9 -9 M15 4h5v5",
    link: "M10 14a3.5 3.5 0 0 0 5 0l4 -4a3.5 3.5 0 0 0 -5 -5l-.5 .5 M14 10a3.5 3.5 0 0 0 -5 0l-4 4a3.5 3.5 0 0 0 5 5l.5 -.5",
  };
  const isFilled = name === "star-filled";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={isFilled ? "currentColor" : "none"}
      stroke={isFilled ? "none" : "currentColor"}
      strokeWidth={isFilled ? "0" : "1.8"}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...p}
    >
      <path d={paths[name] || paths.arrow} />
    </svg>
  );
}
export function StarRating({ count = 0, total = 3, size = 16, className = "" }) {
  return (
    <span className={`star-rating ${className}`} aria-label={`${count} из ${total} звёзд`}>
      {Array.from({ length: total }, (_, i) => {
        const active = i < count;
        return (
          <Icon
            key={i}
            name={active ? "star-filled" : "star"}
            size={size}
            className={active ? "star-active" : "star-empty"}
          />
        );
      })}
    </span>
  );
}

export function Logo() {
  return (
    <div className="logo-mark" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9 19l3 2v-18" />
        <path d="M4 10l8 -2" />
        <path d="M4 18l8 -10" />
        <path d="M20 18l-8 -8l8 -4" />
      </svg>
    </div>
  );
}

export function Stat({ value, label }) {
  return (
    <div className="stat">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}
export function PageTitle({ eyebrow, title, text, className = "" }) {
  return (
    <>
      <div className="page-eyebrow">{eyebrow}</div>
      <div className={`page-heading ${className}`}>
        <div>
          <h1>{title}</h1>
          {text && <p className="muted lead">{text}</p>}
        </div>
      </div>
    </>
  );
}
export function Empty({ title, action }) {
  return (
    <section className="card empty">
      <Icon name="book" size={34} />
      <h2>{title}</h2>
      {action && (
        <button className="secondary" onClick={action}>
          Вернуться
        </button>
      )}
    </section>
  );
}

export function Feedback({ ok, text, label }) {
  return (
    <div className={"feedback " + (ok ? "ok" : "error")} role="status">
      <div className="feedback-label">
        {label || (ok ? "Верно" : "Попробуй ещё раз")}
      </div>
      <MathText content={text} />
    </div>
  );
}
