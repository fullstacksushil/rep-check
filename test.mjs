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

// store.js
import { planProgress, lastWeight, byDay, trend, convert, formKey } from './store.js';
const plan = [{ ex: 'Barbell Squat', sets: 2, reps: 8 }, { ex: 'Plank', sets: 1, reps: 1 }, { ex: 'Barbell Squat', sets: 1, reps: 5 }];
const log = [
  { id: 1, day: '2026-12-10', ex: 'Barbell Squat', reps: 8, weight: 60, unit: 'kg', score: 80 },
  { id: 2, day: '2026-12-11', ex: 'Barbell Squat', reps: 8, weight: 100, unit: 'lb', score: 90 },
  { id: 3, day: '2026-12-11', ex: 'Barbell Squat', reps: 6, weight: '', unit: 'kg', score: null },
  { id: 4, day: '2026-12-11', ex: 'Barbell Squat', reps: 5, weight: 70, unit: 'kg', score: 70 },
];
let pp = planProgress(plan, log, '2026-12-11');
assert.deepEqual(pp.items.map(i => i.done), [2, 0, 1]);
assert.equal(pp.current.ex, 'Plank'); assert.equal(pp.setsDone, 3); assert.equal(pp.setsTotal, 4);
assert.equal(planProgress(plan, [], '2026-12-11').current.ex, 'Barbell Squat');
assert.equal(lastWeight(log, 'Barbell Squat', 4), 100);
assert.equal(lastWeight(log, 'Plank'), '');
const days = byDay(log);
assert.deepEqual(days.map(d => d.day), ['2026-12-11', '2026-12-10']); assert.equal(days[0].groups[0].sets.length, 3);
const tr = trend(log, 'Barbell Squat', 'kg');
assert.deepEqual(tr.map(p => [p.weight, p.reps, p.score]), [[60, 8, 80], [70, 8, 80]]);
assert.equal(convert(100, 'lb', 'kg'), 45.4);
assert.deepEqual(['Barbell Squat', 'Pullups', 'Chin-Up', 'Push-Up', 'Barbell Shoulder Press', 'Hammer Curls', 'Lying Leg Curls', 'Barbell Deadlift', 'Plank', 'Overhead press', 'Bicep curl', 'Push-up', 'Pull-up'].map(formKey),
  ['squat', 'pullup', 'pullup', 'pushup', 'press', 'curl', null, 'deadlift', null, 'press', 'curl', 'pushup', 'pullup']);
console.log('store ok');

// panel.js stateAt: 4 squats, bottom of rep k at t = 2000 + 2000k ms
import { stateAt } from './panel.js';
const sq = analyze(run(4, squat));
const at = t => { const s = stateAt(sq, t); return [s.ri, s.phase, s.done]; };
assert.deepEqual(at(500), [-1, 0, 0]);
assert.deepEqual(at(1600), [0, 1, 0]);
assert.deepEqual(at(2000), [0, 2, 0]);
assert.deepEqual(at(2400), [0, 3, 0]);
assert.deepEqual(at(4000).slice(0, 2), [1, 2]);
assert.deepEqual(at(9800), [-1, 0, 4]);
assert.ok(Math.abs(stateAt(sq, 1600).speed) > 50, 'knee moving fast mid-descent');
for (const r of sq.reps) assert.ok(r.toWork > 0.3 && r.back > 0.3 && r.peak < 100, JSON.stringify(r).slice(0, 120));
console.log('panel ok');
