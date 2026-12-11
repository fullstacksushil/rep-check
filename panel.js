// Graded video frame: the clip (person framed left) + a stat panel on the right, 1080×1920.
// stateAt() is pure so node can test it; drawFrame() only paints.
import { EX, ghostAt } from './analyze.js';

export const W = 1080, H = 1920;
export const PX = 632; // panel left edge: the video area is x < PX
const PY = 24, PW = 424, PH = H - 48, PAD = 28; // panel box
const C = { ink: '#f2f3f5', muted: '#9a9fab', line: 'rgba(255,255,255,.14)', accent: '#4cc9f0', good: '#7ee081', warn: '#ffc145', bad: '#ff5d5d' };
const font = (px, w = 600) => `${w} ${px}px system-ui, -apple-system, sans-serif`;

// What is happening at video time tMs.
export function stateAt(an, tMs) {
  const { S, reps, speed } = an, ex = EX[an.exercise];
  let i = 0, lo = 0, hi = S.t.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (S.t[m] <= tMs) { i = m; lo = m + 1; } else hi = m - 1; }
  const ri = reps.findIndex(r => i >= r.start && i <= r.end);
  const done = reps.filter(r => r.end < i).length; // finished reps so far
  let phase = 0;
  if (ri >= 0) {
    const r = reps[ri], range = Math.max(...S[ex.signal]) - Math.min(...S[ex.signal]);
    phase = Math.abs(S[ex.signal][i] - r.peak) <= 0.1 * range ? 2 : i < r.peakI ? 1 : 3;
  }
  return { i, ri, done, phase, speed: speed[i], rep: ri >= 0 ? ri : done - 1 };
}

export function drawFrame(ctx, video, an, tMs) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  // Cover-fit the clip, slid so the person sits in the free space left of the panel.
  const vw = video.videoWidth, vh = video.videoHeight;
  let T;
  if (vw) {
    const sc = Math.max(W / vw, H / vh), dw = vw * sc, dh = vh * sc;
    const cx = an?.cx ?? vw / 2;
    const dx = Math.min(0, Math.max(W - dw, PX / 2 - cx * sc)), dy = (H - dh) / 2;
    ctx.drawImage(video, dx, dy, dw, dh);
    T = p => ({ x: dx + p.x * sc, y: dy + p.y * sc }); // video px -> canvas
  }
  if (!an || an.error) return;
  const ex = EX[an.exercise], st = stateAt(an, tMs), { S, reps } = an;
  if (T && an.P) coach(ctx, an, st, T);
  const n = reps.length, rep = reps[st.rep], last = reps[st.done - 1];

  ctx.fillStyle = 'rgba(10,11,15,.78)'; round(ctx, PX, PY, PW, PH, 28); ctx.fill();
  const x = PX + PAD, w = PW - 2 * PAD;
  let y = PY + PAD;

  // Header
  ctx.textBaseline = 'top';
  text(ctx, an.name.toUpperCase(), x, y, font(34, 800), C.ink);
  text(ctx, `${an.score}/100`, x + w, y, font(34, 800), scoreColor(an.score), 'right');
  y += 46;
  text(ctx, `${an.side} side, ${st.ri >= 0 ? `rep ${st.ri + 1} of ${n}` : st.done ? `${st.done} of ${n} done` : 'get set'}`, x, y, font(24, 500), C.muted);
  y += 48;

  // Phase pills
  const pw = (w - 18) / 4;
  ex.phases.forEach((p, k) => {
    const on = st.phase === k, px = x + k * (pw + 6);
    ctx.fillStyle = on ? C.ink : 'rgba(255,255,255,.08)'; round(ctx, px, y, pw, 44, 22); ctx.fill();
    text(ctx, p, px + pw / 2, y + 12, font(18, 600), on ? '#0e0f13' : C.muted, 'center');
  });
  y += 68;

  // Rep score cards (last 10)
  const first = Math.max(0, n - 10), cw = (w - 4 * 8) / 5;
  reps.slice(first).forEach((r, k) => {
    const cx = x + (k % 5) * (cw + 8), cy = y + Math.floor(k / 5) * 92, i = first + k, finished = i < st.done;
    ctx.fillStyle = i === st.ri ? 'rgba(76,201,240,.18)' : 'rgba(255,255,255,.06)'; round(ctx, cx, cy, cw, 84, 14); ctx.fill();
    text(ctx, `rep ${i + 1}`, cx + cw / 2, cy + 10, font(18, 500), C.muted, 'center');
    text(ctx, finished ? String(r.score) : '–', cx + cw / 2, cy + 36, font(34, 800), finished ? scoreColor(r.score) : C.muted, 'center');
  });
  y += Math.ceil(Math.min(n, 10) / 5) * 92 + 28;

  // Signal graph: whole set muted, played part in accent, rep starts marked, playhead
  text(ctx, `${ex.live[0][1]} angle`, x, y, font(22, 600), C.muted); y += 34;
  const gh = 200, v = S[ex.signal], vmin = Math.min(...v), vmax = Math.max(...v), t0 = S.t[0], t1 = S.t.at(-1) || 1;
  const gx = t => x + (t - t0) / ((t1 - t0) || 1) * w, gy = a => y + 8 + (1 - (a - vmin) / ((vmax - vmin) || 1)) * (gh - 16);
  ctx.strokeStyle = C.line; ctx.lineWidth = 2;
  for (const r of reps) { ctx.beginPath(); ctx.moveTo(gx(S.t[r.start]), y); ctx.lineTo(gx(S.t[r.start]), y + gh); ctx.stroke(); }
  reps.forEach((r, k) => text(ctx, String(k + 1), gx(S.t[r.start]) + 6, y + gh - 26, font(18, 600), C.muted));
  path(ctx, v, 0, v.length - 1, gx, gy, S.t, 'rgba(255,255,255,.28)');
  path(ctx, v, 0, st.i, gx, gy, S.t, C.accent);
  ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx(S.t[st.i]), y); ctx.lineTo(gx(S.t[st.i]), y + gh); ctx.stroke();
  y += gh + 28;

  // Speed now
  const sp = Math.round(Math.abs(st.speed));
  text(ctx, `${sp}°/s`, x, y, font(72, 800), C.ink);
  text(ctx, `${ex.live[0][1].toLowerCase()} speed now`, x, y + 84, font(22, 500), C.muted);
  text(ctx, st.ri >= 0 ? ex.phases[st.phase] : 'resting', x + w, y + 28, font(26, 700), C.accent, 'right');
  y += 136;

  // Numbers for the rep in view (or the last finished one)
  if (rep) {
    const shown = reps.indexOf(rep), r1 = reps[0];
    section(ctx, `Rep ${shown + 1} numbers`, x, y); y += 40;
    const pk = r => r.peakCms ?? r.peakSpeed;
    const rows = [
      [`${ex.phases[1]} time`, `${rep.toWork.toFixed(1)} s`],
      [`${ex.phases[3]} time`, `${rep.back.toFixed(1)} s`],
      ...(rep.travelCm != null ? [
        [an.track === 'wr' ? 'Bar travel' : 'Hip travel', `${Math.round(rep.travelCm)} cm`],
        ['Avg up speed', `${(rep.upCms / 100).toFixed(2)} m/s`],
      ] : [
        ['Peak speed', `${Math.round(rep.peakSpeed)}°/s`],
        [`${ex.live[0][1]} at ${ex.phases[2]}`, `${Math.round(rep.peak)}°`],
      ]),
      ...(shown ? [['Peak speed vs rep 1', `${pk(rep) >= pk(r1) ? '+' : ''}${Math.round((pk(rep) / pk(r1) - 1) * 100)}%`]] : []),
    ];
    for (const [k, val] of rows) { kv(ctx, k, val, x, y, w); y += 38; }
    y += 18;
  }

  // Live angles
  section(ctx, 'Live', x, y); y += 40;
  ex.live.forEach(([k, label], j) => { kv(ctx, `${j + 1}  ${label}`, `${Math.round(S[k][st.i])}°`, x, y, w); y += 38; });
  y += 18;

  // Checks for the rep in view
  if (rep) {
    const shown = reps.indexOf(rep), finished = shown < st.done;
    section(ctx, `Rep ${shown + 1} checks`, x, y); y += 40;
    for (const c of rep.checks) {
      if (y > PY + PH - 150) break;
      ctx.fillStyle = finished ? C[c.status] : C.muted; ctx.beginPath(); ctx.arc(x + 8, y + 13, 7, 0, 7); ctx.fill();
      kv(ctx, `    ${c.label}`, finished ? c.status === 'good' ? 'good' : c.status === 'warn' ? 'check' : 'fix' : 'waiting', x, y, w);
      y += 38;
    }
  }

  // Cue bar: first problem on the last finished rep
  const fix = last?.checks.find(c => c.status !== 'good');
  const cue = !last ? 'Get set' : fix ? fix.cue : 'Good rep';
  const bg = !last ? 'rgba(255,255,255,.12)' : fix ? (fix.status === 'bad' ? C.bad : C.warn) : C.good;
  const by = PY + PH - 112;
  ctx.fillStyle = bg; round(ctx, x - 8, by, w + 16, 88, 18); ctx.fill();
  wrap(ctx, cue, x + 10, by + 15, w - 20, font(26, 700), last ? '#0e0f13' : C.ink, 2);
  return T; // video px -> canvas, for cropping stills
}

// Coach lines on the video, analyzed side only: ghost of the best rep, bar path, limbs, joints, angle labels, biggest gap.
const LIMBS = [['sh', 'el', 'wr'], ['sh', 'hip', 'kn', 'an']];
const LABEL_AT = { knee: ['kn', 'hip', 'an'], hip: ['hip', 'sh', 'kn'], elbow: ['el', 'sh', 'wr'] }; // live angle -> joint and its two neighbours
function coach(ctx, an, st, T) {
  const { P, S, reps } = an, i = st.i, r = reps[st.ri], ex = EX[an.exercise];
  const at = (k, j = i) => T({ x: P[k].x[j], y: P[k].y[j] });
  const col = !r ? '#fff' : C[r.checks.some(c => c.status === 'bad') ? 'bad' : r.checks.some(c => c.status === 'warn') ? 'warn' : 'good'];
  const lines = (pt, color, w) => {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round';
    for (const l of LIMBS) { ctx.beginPath(); l.forEach((k, n) => { const p = pt(k); n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.stroke(); }
  };
  ctx.save();
  if (r && st.ri !== an.ref && reps.length > 1) { // ghost: see-through, thinner, under the user's lines
    const g = ghostAt(P, S.t, reps[an.ref], r, i, an.anchor);
    ctx.globalAlpha = 0.4; lines(k => T(g.pts[k]), '#fff', 5); ctx.globalAlpha = 1;
  }
  if (r && an.track === 'wr' && i > r.start) { // bar path so far this rep
    ctx.setLineDash([0, 14]); ctx.strokeStyle = C.accent; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath();
    for (let j = r.start; j <= i; j++) { const p = at('wr', j); j === r.start ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y); }
    ctx.stroke(); ctx.setLineDash([]);
  }
  lines(at, col, 8);
  for (const k of ['sh', 'el', 'hip', 'kn']) {
    const p = at(k); ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#0e0f13'; ctx.lineWidth = 2; ctx.stroke();
  }
  // Angle labels sit outside the bend: opposite the sum of the unit vectors to the two neighbours.
  for (const [key] of ex.live) {
    if (!LABEL_AT[key]) continue; // torso / upper arm / body line are not joints, the panel shows them
    const [p, a, b] = LABEL_AT[key].map(k => at(k)), u = unit(a.x - p.x, a.y - p.y), v = unit(b.x - p.x, b.y - p.y);
    let o = unit(-(u.x + v.x), -(u.y + v.y));
    if (Math.hypot(u.x + v.x, u.y + v.y) < 0.3) { const sg = u.y < 0 ? -1 : 1; o = { x: sg * u.y, y: -sg * u.x }; } // nearly straight: go sideways, rightwards
    pill(ctx, `${Math.round(S[key][i])}°`, p.x + o.x * 68, p.y + o.y * 50, C.ink);
  }
  const gap = r?.gap;
  if (gap && Math.abs(S.t[i] - S.t[gap.i]) <= 300) { // biggest gap, shown for 0.6 s around its moment
    const p = at(gap.joint); ctx.strokeStyle = C.bad; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, 7); ctx.stroke();
    pill(ctx, gap.label, p.x, p.y - 66, C.bad);
  }
  ctx.restore();
}
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
function pill(ctx, s, cx, cy, color) { // small dark rounded label centred on cx, cy
  ctx.font = font(24, 700); ctx.textBaseline = 'middle'; const w = ctx.measureText(s).width + 20;
  cx = Math.max(w / 2 + 8, Math.min(PX - 8 - w / 2, cx)); // keep it on the video, off the panel
  ctx.fillStyle = 'rgba(10,11,15,.82)'; round(ctx, cx - w / 2, cy - 18, w, 36, 10); ctx.fill();
  text(ctx, s, cx, cy, font(24, 700), color, 'center');
}

const scoreColor = s => s >= 85 ? C.good : s >= 65 ? C.warn : C.bad;
function text(ctx, s, x, y, f, color, align = 'left') { ctx.font = f; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(s, x, y); }
function section(ctx, s, x, y) { text(ctx, s, x, y, font(24, 700), C.ink); }
function kv(ctx, k, v, x, y, w) { text(ctx, k, x, y, font(22, 500), C.muted); text(ctx, v, x + w, y, font(22, 700), C.ink, 'right'); }
function round(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function path(ctx, v, a, b, gx, gy, t, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath();
  for (let i = a; i <= b; i++) i === a ? ctx.moveTo(gx(t[i]), gy(v[i])) : ctx.lineTo(gx(t[i]), gy(v[i]));
  ctx.stroke();
}
function wrap(ctx, s, x, y, w, f, color, maxLines) {
  ctx.font = f; ctx.fillStyle = color; ctx.textAlign = 'left';
  const lines = [''];
  for (const word of s.split(' ')) {
    const tryLine = lines.at(-1) ? lines.at(-1) + ' ' + word : word;
    if (ctx.measureText(tryLine).width > w && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = tryLine;
  }
  const n = Math.min(lines.length, maxLines), y0 = y + (maxLines - n) * 16; // centre in a maxLines-tall box
  lines.slice(0, n).forEach((l, k) => ctx.fillText(l, x, y0 + k * 32));
}
