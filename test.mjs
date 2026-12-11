// node test.mjs — synthetic side-on stick figures through the real analyze().
import assert from 'node:assert/strict';
import { analyze, countReps } from './analyze.js';

const rad = x => x * Math.PI / 180;
const noise = () => (Math.random() - 0.5) * 2; // ±1 px
function frame(t, pts) { // pts: { nose, sh, el, wr, hip, kn, an } left side, facing +x
  const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }));
  const ids = { nose: 0, sh: 11, el: 13, wr: 15, hip: 23, kn: 25, an: 27 };
  for (const [k, p] of Object.entries(pts)) {
    lm[ids[k]] = { x: p.x + noise(), y: p.y + noise(), v: 0.95 };
    if (k !== 'nose') lm[ids[k] + 1] = { x: p.x + 5, y: p.y, v: 0.3 }; // far side, mostly hidden
  }
  return { t, lm };
}
const add = (p, len, deg) => ({ x: p.x + len * Math.sin(rad(deg)), y: p.y - len * Math.cos(rad(deg)) }); // deg from straight up
// s(t) in 0..1: 0 = rest, 1 = work end. 2 s per rep, 1 s standing still before and after.
const run = (reps, pose) => {
  const out = [];
  for (let t = 0; t <= (reps * 2 + 2) * 1000; t += 33) {
    const k = t / 1000 - 1, s = k < 0 || k > reps * 2 ? 0 : (1 - Math.cos(Math.PI * k)) / 2;
    out.push(frame(t, pose(s)));
  }
  return out;
};

const curl = s => { // elbow 170° -> 40°
  const sh = { x: 100, y: 100 }, hip = { x: 100, y: 200 }, el = add(sh, 60, 180);
  const kn = add(hip, 80, 180), an = add(kn, 80, 180);
  return { nose: { x: 110, y: 70 }, sh, el, wr: add(el, 50, 170 - 130 * s), hip, kn, an };
};
const squat = s => { // shin tilts 30°, thigh goes horizontal, torso leans 35°
  const an = { x: 100, y: 360 }, kn = add(an, 80, 30 * s), hip = add(kn, 80, -90 * s), sh = add(hip, 100, 35 * s);
  const el = add(sh, 60, 180), wr = add(el, 50, 180);
  return { nose: add(sh, 30, 20), sh, el, wr, hip, kn, an };
};

let r = analyze(run(5, curl));
assert.equal(r.exercise, 'curl', JSON.stringify(r).slice(0, 200));
assert.equal(r.reps.length, 5);
assert.ok(r.score >= 90, `clean curls scored ${r.score}`);

r = analyze(run(4, squat));
assert.equal(r.exercise, 'squat');
assert.equal(r.reps.length, 4);
assert.equal(r.reps[0].checks.find(c => c.label === 'Depth').status, 'good');

r = analyze(run(4, s => squat(s * 0.45))); // half squats
assert.equal(r.reps.length, 4);
assert.notEqual(r.reps[0].checks.find(c => c.label === 'Depth').status, 'good');
assert.equal(r.fixes[0].label, 'Depth');

// counter: 6 noisy cycles of a sine, starting and ending at rest
const sine = Array.from({ length: 600 }, (_, i) => 120 + 50 * Math.cos(i / 100 * 2 * Math.PI) + noise() * 3);
assert.equal(countReps(sine, 'min').length, 6);
assert.equal(countReps(sine.map(() => 120), 'min').length, 0); // standing still

assert.ok(analyze([]).error);
console.log('ok');
