// Pure rep analysis, no DOM, so node can test it.
// frames: [{ t: ms since record start, lm: 33 × { x, y, v } in pixels }] from MediaPipe PoseLandmarker.
// Angles are 2D in the camera plane: a side-on camera gives the truest numbers.

const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; };
const deg = r => r * 180 / Math.PI;
const angle = (a, b, c) => { // angle at b
  const ux = a.x - b.x, uy = a.y - b.y, vx = c.x - b.x, vy = c.y - b.y;
  return Math.abs(deg(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)));
};
const fromVertical = (low, high) => deg(Math.atan2(Math.abs(high.x - low.x), low.y - high.y)); // 0 = high is straight above low
const smooth = (a, k = 2) => a.map((_, i) => {
  const s = a.slice(Math.max(0, i - k), i + k + 1);
  return s.reduce((x, y) => x + y, 0) / s.length;
});

// Left-side landmark ids; the right side is id + 1.
const SH = 11, EL = 13, WR = 15, HIP = 23, KN = 25, AN = 27, NOSE = 0;

function series(frames) {
  const vis = o => frames.reduce((s, f) => s + [SH, EL, WR, HIP, KN, AN].reduce((t, i) => t + (f.lm[i + o].v ?? 1), 0), 0);
  const o = vis(1) > vis(0) ? 1 : 0; // use the side facing the camera
  const S = { t: [], knee: [], hip: [], elbow: [], torso: [], upperArm: [], body: [], shY: [], wrY: [], wristUp: [], chinGap: [] };
  for (const { t, lm } of frames) {
    const [sh, el, wr, hp, kn, an] = [SH, EL, WR, HIP, KN, AN].map(i => lm[i + o]), nose = lm[NOSE];
    const torsoLen = Math.hypot(sh.x - hp.x, sh.y - hp.y) || 1;
    S.t.push(t);
    S.knee.push(angle(hp, kn, an));
    S.hip.push(angle(sh, hp, kn));
    S.elbow.push(angle(sh, el, wr));
    S.torso.push(fromVertical(hp, sh));
    S.upperArm.push(fromVertical(el, sh));
    S.body.push(angle(sh, hp, an));
    S.shY.push(sh.y / torsoLen);
    S.wrY.push(wr.y / torsoLen);
    S.wristUp.push(wr.y < nose.y ? 1 : 0);
    S.chinGap.push((nose.y - wr.y) / torsoLen); // < 0 means chin above the hands
  }
  for (const k of Object.keys(S)) if (k !== 't' && k !== 'wristUp') S[k] = smooth(S[k]);
  return { S, side: o ? 'right' : 'left' };
}

// Guess the exercise from which joints move.
export function classify(S) {
  const r = k => pct(S[k], 98) - pct(S[k], 2);
  const mean = k => S[k].reduce((a, b) => a + b, 0) / S[k].length;
  if (pct(S.torso, 50) > 55 && pct(S.body, 50) > 140) return 'pushup'; // horizontal and straight
  const legs = Math.max(r('knee'), r('hip'));
  if (r('elbow') > 40 && r('elbow') > legs) {
    if (r('shY') > r('wrY')) return 'pullup'; // body moves, hands fixed
    return mean('wristUp') > 0.15 ? 'press' : 'curl';
  }
  if (legs > 40) return r('knee') > 0.7 * r('hip') ? 'squat' : 'deadlift';
  return null;
}

// Hysteresis rep counter. peak = which end of the signal is the "work" end.
export function countReps(v, peak) {
  const lo = pct(v, 1), hi = pct(v, 99), range = hi - lo;
  if (range < 30) return [];
  const flip = peak === 'min' ? 1 : -1;
  const restT = flip > 0 ? hi - 0.3 * range : lo + 0.3 * range;
  const peakT = flip > 0 ? lo + 0.3 * range : hi - 0.3 * range;
  const reps = [];
  let rested = false, left = 0, cur = null;
  v.forEach((x, i) => {
    if (flip * (x - restT) >= 0) { // in the rest zone
      if (cur) { cur.end = i; reps.push(cur); cur = null; }
      rested = true; left = i;
    } else if (flip * (x - peakT) <= 0 && rested) { // reached the work end
      cur = { start: left }; rested = false;
    }
  });
  if (cur) { cur.end = v.length - 1; reps.push(cur); }
  return reps;
}

function win(S, a, b) {
  const sl = k => S[k].slice(a, b + 1);
  const arg = (k, better) => { let best = a; for (let i = a; i <= b; i++) if (better(S[k][i], S[k][best])) best = i; return best; };
  return {
    min: k => Math.min(...sl(k)),
    max: k => Math.max(...sl(k)),
    range: k => Math.max(...sl(k)) - Math.min(...sl(k)),
    at: (k, i) => S[k][i],
    argmin: k => arg(k, (x, y) => x < y),
    argmax: k => arg(k, (x, y) => x > y),
    secs: (S.t[b] - S.t[a]) / 1000,
  };
}

const g = (v, good, warn, higherIsBetter) => higherIsBetter
  ? (v >= good ? 'good' : v >= warn ? 'warn' : 'bad')
  : (v <= good ? 'good' : v <= warn ? 'warn' : 'bad');
const C = (label, status, okCue, fixCue) => ({ label, status, cue: status === 'good' ? okCue : fixCue });
const d = v => Math.round(v) + '°';
export const PEN = { good: 0, warn: 10, bad: 25 };

// w = the working part of the rep, p = w padded with the rest position on both sides.
export const EX = {
  squat: { name: 'Squat', signal: 'knee', peak: 'min',
    phases: ['standing', 'down', 'bottom', 'up'], live: [['knee', 'Knee'], ['hip', 'Hip'], ['torso', 'Torso lean']], checks: (w, p) => {
    const knee = w.min('knee'), top = p.max('knee'), lean = w.at('torso', w.argmin('knee'));
    return [
      C('Depth', g(knee, 95, 110, false), `Good depth, knee ${d(knee)}`, `Squat deeper, knee only bent to ${d(knee)}`),
      C('Full lockout', g(top, 165, 155, true), 'Stood all the way up', `Stand fully up, knee ${d(top)} at the top`),
      C('Chest up', g(lean, 45, 55, false), `Torso lean ${d(lean)}`, `Keep your chest up, leaned ${d(lean)} at the bottom`),
    ];
  } },
  deadlift: { name: 'Deadlift', signal: 'hip', peak: 'max',
    phases: ['floor', 'pull', 'lockout', 'lower'], live: [['hip', 'Hip'], ['knee', 'Knee'], ['torso', 'Torso lean']], checks: (w, p) => {
    const hip = p.max('hip'), knee = p.at('knee', p.argmax('hip'));
    return [
      C('Hip lockout', g(hip, 170, 160, true), 'Hips fully locked out', `Push the hips through, ${d(hip)} at the top`),
      C('Knees locked', g(knee, 165, 155, true), 'Knees straight at the top', `Straighten your knees at the top, ${d(knee)}`),
    ];
  } },
  pushup: { name: 'Push-up', signal: 'elbow', peak: 'min',
    phases: ['top', 'down', 'bottom', 'up'], live: [['elbow', 'Elbow'], ['body', 'Body line'], ['torso', 'Body from vertical']], checks: (w, p) => {
    const bottom = w.min('elbow'), top = p.max('elbow'), line = w.min('body');
    return [
      C('Depth', g(bottom, 95, 110, false), `Good depth, elbow ${d(bottom)}`, `Go lower, elbow only bent to ${d(bottom)}`),
      C('Full lockout', g(top, 160, 150, true), 'Arms straight at the top', `Push all the way up, elbow ${d(top)}`),
      C('Body straight', g(line, 165, 155, true), 'Body in a straight line', `Keep hips in line with shoulders and ankles, bent to ${d(line)}`),
    ];
  } },
  curl: { name: 'Bicep curl', signal: 'elbow', peak: 'min',
    phases: ['bottom', 'curl', 'squeeze', 'lower'], live: [['elbow', 'Elbow'], ['upperArm', 'Upper arm from vertical'], ['torso', 'Torso lean']], checks: (w, p) => {
    const top = w.min('elbow'), bottom = p.max('elbow'), arm = w.max('upperArm'), swing = p.range('torso');
    return [
      C('Full curl', g(top, 60, 75, false), `Full curl, elbow ${d(top)}`, `Curl higher, elbow only bent to ${d(top)}`),
      C('Full extension', g(bottom, 150, 140, true), 'Arm straight at the bottom', `Lower all the way, elbow ${d(bottom)}`),
      C('Elbow pinned', g(arm, 25, 35, false), 'Elbow stayed at your side', `Keep the elbow at your side, it drifted ${d(arm)}`),
      C('No swing', g(swing, 8, 15, false), 'No body swing', `Stop swinging, torso moved ${d(swing)}`),
    ];
  } },
  press: { name: 'Overhead press', signal: 'elbow', peak: 'max',
    phases: ['rack', 'press', 'lockout', 'lower'], live: [['elbow', 'Elbow'], ['upperArm', 'Upper arm from vertical'], ['torso', 'Torso lean']], checks: (w, p) => {
    const top = p.max('elbow'), bottom = p.min('elbow'), lean = p.max('torso');
    return [
      C('Full lockout', g(top, 160, 150, true), 'Arms locked out overhead', `Press all the way up, elbow ${d(top)}`),
      C('Full range', g(bottom, 90, 105, false), 'Bar back to the shoulders', `Bring it down to your shoulders, elbow ${d(bottom)}`),
      C('No lean back', g(lean, 12, 20, false), 'Torso stayed upright', `Squeeze glutes, torso leaned ${d(lean)}`),
    ];
  } },
  pullup: { name: 'Pull-up', signal: 'elbow', peak: 'min',
    phases: ['hang', 'pull', 'top', 'lower'], live: [['elbow', 'Elbow'], ['torso', 'Torso swing']], checks: (w, p) => {
    const hang = p.max('elbow'), chin = w.at('chinGap', w.argmin('elbow')), kip = p.range('torso');
    return [
      C('Full hang', g(hang, 155, 145, true), 'Full hang at the bottom', `Hang all the way down, elbow ${d(hang)}`),
      C('Chin over bar', g(chin, 0, 0.15, false), 'Chin cleared your hands', 'Pull higher, chin stayed below your hands'),
      C('No kipping', g(kip, 15, 25, false), 'Strict, no swing', `Stop swinging, torso moved ${d(kip)}`),
    ];
  } },
};

export function analyze(frames, force) {
  frames = frames.filter(f => Math.max(f.lm[SH].v, f.lm[SH + 1].v) > 0.5 && Math.max(f.lm[HIP].v, f.lm[HIP + 1].v) > 0.5);
  if (frames.length < 15) return { error: 'No person found. Keep your whole body in frame.' };
  const { S, side } = series(frames);
  const key = force || classify(S);
  if (!key) return { error: 'Could not tell which exercise this is. Pick it below.' };
  const ex = EX[key], pad = 15, n = S.t.length;
  const v = S[ex.signal];
  // Joint speed in °/s (no height input, so no m/s), signed: + = angle opening.
  const speed = smooth(v.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return (v[b] - v[a]) / (((S.t[b] - S.t[a]) / 1000) || 1); }));
  const reps = countReps(v, ex.peak)
    .filter(r => S.t[r.end] - S.t[r.start] > 250) // ignore jitter
    .map(r => {
      const w = win(S, r.start, r.end), p = win(S, Math.max(0, r.start - pad), Math.min(n - 1, r.end + pad));
      const secs = w.secs.toFixed(1);
      const checks = [...ex.checks(w, p), C('Control', g(w.secs, 0.8, 0.5, true), `Controlled, ${secs} s`, `Slow down, rep took ${secs} s`)];
      const peakI = ex.peak === 'min' ? w.argmin(ex.signal) : w.argmax(ex.signal);
      let peakSpeed = 0; for (let i = r.start; i <= r.end; i++) peakSpeed = Math.max(peakSpeed, Math.abs(speed[i]));
      return {
        t: S.t[r.start], score: Math.max(0, 100 - checks.reduce((s, c) => s + PEN[c.status], 0)), checks,
        // ponytail: times run between the 30% thresholds countReps uses, so they read a little short of the true rep.
        start: r.start, end: r.end, peakI, peak: v[peakI], peakSpeed,
        toWork: (S.t[peakI] - S.t[r.start]) / 1000, back: (S.t[r.end] - S.t[peakI]) / 1000,
      };
    });
  const fixes = {};
  for (const r of reps) for (const c of r.checks) if (c.status !== 'good') {
    const f = fixes[c.label] ||= { label: c.label, count: 0, bad: 0, cue: c.cue };
    f.count++;
    if (c.status === 'bad') { f.bad++; f.cue = c.cue; }
  }
  return {
    exercise: key, name: ex.name, side, reps, S, speed,
    cx: pct(frames.map(f => (f.lm[HIP].x + f.lm[HIP + 1].x) / 2), 50), // where the person stands, for framing the export
    score: reps.length ? Math.round(reps.reduce((s, r) => s + r.score, 0) / reps.length) : 0,
    fixes: Object.values(fixes).sort((a, b) => b.bad - a.bad || b.count - a.count),
  };
}
