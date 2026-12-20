// Shared, deterministic SVG plot renderer. No canvas, external fonts or raster data.
export const escapeSvg = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));

const getDecimals = step => {
  const s = String(step || 1);
  const idx = s.indexOf('.');
  return idx >= 0 ? s.length - idx - 1 : 0;
};

const formatNum = (n, dec = 0) => {
  return Number(n.toFixed(6)).toLocaleString('ru-RU', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
    useGrouping: false
  });
};

const txt = s => escapeSvg(s).replace(/_\{([^}]+)\}|_([\p{L}\p{N}]+)/gu, (_, a, b) => `<tspan baseline-shift="sub" font-size="75%">${a || b}</tspan>`);

const ticks = (a, grid = false) => {
  if (!grid && a.ticks) return a.ticks;
  const d = grid ? (a.grid || a.step) : a.step;
  const out = [];
  if (!(d > 0)) return out;
  const dec = getDecimals(d);
  for (let v = Math.ceil((a.min - 1e-7) / d) * d, i = 0; v <= a.max + 1e-7 && i < 150; v += d, i++) {
    const val = +v.toFixed(8);
    out.push({ at: val, label: formatNum(val, dec) });
  }
  return out;
};

// Monotone Hermite interpolation; no spline overshoot at extrema or flat segments.
function curve(points) {
  if (points.length < 3) return 'M' + points.map(p => p.join(',')).join('L');
  let p = points;
  if (p[0][0] > p.at(-1)[0]) p = p.slice().reverse();
  if (p.some((v, i) => i && v[0] <= p[i - 1][0])) return 'M' + points.map(p => p.join(',')).join('L');
  const d = p.slice(1).map((v, i) => (v[1] - p[i][1]) / (v[0] - p[i][0]));
  const m = p.map((_, i) => i === 0 ? d[0] : i === p.length - 1 ? d.at(-1) : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  let s = `M${p[0]}`;
  for (let i = 1; i < p.length; i++) {
    let h = (p[i][0] - p[i - 1][0]) / 3;
    s += `C${p[i - 1][0] + h},${p[i - 1][1] + h * m[i - 1]} ${p[i][0] - h},${p[i][1] - h * m[i]} ${p[i]}`;
  }
  return s;
}

export function plotSvg(f, opts = {}) {
  // Dimensions with generous padding to prevent any text clipping or arrow collision
  const W = 580, H = 340, L = 64, R = 64, T = 46, B = 48;
  const x = f.x, y = f.y;
  const X = v => L + (v - x.min) / (x.max - x.min) * (W - L - R);
  const Y = v => H - B - (v - y.min) / (y.max - y.min) * (H - T - B);
  const x0 = X(Math.max(x.min, Math.min(x.max, 0)));
  const y0 = Y(Math.max(y.min, Math.min(y.max, 0)));

  const text = (a, b, s, anchor = 'middle', size = 15, color = '#0f172a', weight = '500') =>
    `<text x="${a}" y="${b}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${color}">${txt(s)}</text>`;

  let a = [];
  const qualitative = x.ticks?.length === 0 || (x.ticks && x.ticks.every(t => String(t.label).match(/[a-zА-Яа-я]/))) || y.ticks?.length === 0;
  const grid = opts.grid ?? !qualitative;

  // Background grid
  if (grid) {
    for (const t of ticks(x, true)) {
      a.push(`<line x1="${X(t.at)}" y1="${T}" x2="${X(t.at)}" y2="${H - B}" stroke="#f1f5f9" stroke-width="1.2"/>`);
    }
    for (const t of ticks(y, true)) {
      a.push(`<line x1="${L}" y1="${Y(t.at)}" x2="${W - R}" y2="${Y(t.at)}" stroke="#f1f5f9" stroke-width="1.2"/>`);
    }
  }

  // Filled region if requested
  if (f.fill && f.fill.points) {
    const pts = f.fill.points.map(([px, py]) => `${X(px).toFixed(1)},${Y(py).toFixed(1)}`).join(' ');
    a.push(`<polygon points="${pts}" fill="${f.fill.color || '#3b82f6'}" fill-opacity="${f.fill.opacity || 0.16}"/>`);
  }

  const line = (ps, color = '#2563eb', width = 2.8, dash = false, smooth = false) =>
    `<path d="${smooth ? curve(ps) : 'M' + ps.map(p => p.join(',')).join('L')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${dash ? 'stroke-dasharray="4 4"' : ''}/>`;

  // Axes lines with arrows
  // Vertical Y axis
  a.push(
    line([[x0, H - B], [x0, T - 12]], '#0f172a', 1.8),
    `<polygon points="${x0},${T - 18} ${x0 - 4.5},${T - 8} ${x0 + 4.5},${T - 8}" fill="#0f172a"/>`
  );
  // Horizontal X axis
  a.push(
    line([[L, y0], [W - R + 14, y0]], '#0f172a', 1.8),
    `<polygon points="${W - R + 20},${y0} ${W - R + 10},${y0 - 4.5} ${W - R + 10},${y0 + 4.5}" fill="#0f172a"/>`
  );

  // Axis Ticks and values
  for (const t of ticks(x)) {
    if (Math.abs(t.at) < 1e-7 && Math.abs(x0 - L) < 5) continue;
    a.push(
      line([[X(t.at), y0], [X(t.at), y0 + 5]], '#64748b', 1.2),
      text(X(t.at), y0 + 20, t.label, 'middle', 13, '#475569', '500')
    );
  }

  for (const t of ticks(y)) {
    if (Math.abs(t.at) < 1e-7 && Math.abs(y0 - (H - B)) < 5) continue;
    a.push(
      line([[x0 - 5, Y(t.at)], [x0, Y(t.at)]], '#64748b', 1.2),
      text(x0 - 9, Y(t.at) + 4, t.label, 'end', 13, '#475569', '500')
    );
  }

  // Origin '0' mark
  a.push(text(x0 - 9, y0 + 17, '0', 'end', 13, '#64748b', '600'));

  // Guide lines for points
  for (const d of f.dots || []) {
    if (d.guides || opts.guides) {
      a.push(line([[X(d.at[0]), y0], [X(d.at[0]), Y(d.at[1])], [x0, Y(d.at[1])]], '#94a3b8', 1.2, true));
    }
  }

  // Data curves
  const lineColors = ['#2563eb', '#dc2626', '#16a34a', '#d97706'];
  for (const [i, l] of (f.lines || []).entries()) {
    const ps = l.points.map(([a, b]) => [X(a), Y(b)]);
    const isGuide = l.dashed;
    const col = l.color || (isGuide ? '#94a3b8' : lineColors[i % lineColors.length]);
    a.push(line(ps, col, l.width || (isGuide ? 1.5 : 3), isGuide, l.smooth));

    // Direction arrows along line segments (for thermodynamic processes)
    if (l.arrows) {
      for (let k = 0; k < l.points.length - 1; k++) {
        const p1 = [X(l.points[k][0]), Y(l.points[k][1])];
        const p2 = [X(l.points[k + 1][0]), Y(l.points[k + 1][1])];
        const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2;
        const angle = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
        const al = 9;
        const a1x = mx - al * Math.cos(angle - Math.PI / 6);
        const a1y = my - al * Math.sin(angle - Math.PI / 6);
        const a2x = mx - al * Math.cos(angle + Math.PI / 6);
        const a2y = my - al * Math.sin(angle + Math.PI / 6);
        a.push(`<polygon points="${mx},${my} ${a1x},${a1y} ${a2x},${a2y}" fill="${col}"/>`);
      }
    }

    // Line label
    if (l.label) {
      const at = l.labelAt || l.points.at(-1);
      a.push(text(Math.min(W - R - 10, X(at[0]) + 10), Math.max(T + 16, Y(at[1]) - 8), l.label, 'start', 15, col, '700'));
    }
  }

  // Dots and labels
  for (const d of f.dots || []) {
    const [a0, b] = d.at;
    a.push(`<circle cx="${X(a0)}" cy="${Y(b)}" r="${d.r || 4.5}" fill="${d.color || '#2563eb'}" stroke="#ffffff" stroke-width="2"/>`);
    if (d.label) {
      let dx = d.dx ?? 8, dy = d.dy ?? -10;
      if (X(a0) > W - R - 15) dx = -18;
      a.push(text(X(a0) + dx, Y(b) + dy, d.label, 'start', 16, '#0f172a', '700'));
    }
  }

  // Axis labels: cleanly placed outside the plot box without ANY collision!
  // Y-axis label: placed above the top arrow
  a.push(text(x0 <= L + 15 ? L : x0, T - 26, y.label, x0 <= L + 15 ? 'start' : 'middle', 15, '#0f172a', '700'));
  // X-axis label: placed to the right of the right arrow, text-anchor="start"
  a.push(text(W - R + 24, y0 + 5, x.label, 'start', 15, '#0f172a', '700'));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeSvg(opts.title || `График: ${y.label} от ${x.label}`)}" style="display:block;width:100%;max-width:540px;margin:0 auto;height:auto;border-radius:10px;box-shadow:0 1px 3px rgba(0,0,0,0.06);background:#fff;"><rect width="${W}" height="${H}" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/><g font-family="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif">${a.join('')}</g></svg>`;
}

