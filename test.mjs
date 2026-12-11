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

// ghost rep + real distances: 4 squats, rep 3 only goes 75% down
import { ghostAt } from './analyze.js';
const fr = [];
for (let t = 0; t <= 10000; t += 33) { const k = t / 1000 - 1, s = k < 0 || k > 8 ? 0 : (1 - Math.cos(Math.PI * k)) / 2; fr.push(frame(t, squat(k > 4 && k < 6 ? s * 0.75 : s))); }
let gh = analyze(fr);
assert.equal(gh.reps.length, 4);
assert.ok(gh.ref !== 2 && gh.reps[gh.ref].score === Math.max(...gh.reps.map(r => r.score)), `ref ${gh.ref}`);
assert.equal(gh.reps[gh.ref].gap, undefined);
assert.match(gh.reps[2].gap.label, /^(Knee|Hip|Torso lean) \d+° off$/, JSON.stringify(gh.reps[2].gap));
assert.ok(Math.abs(gh.S.t[gh.reps[2].gap.i] - 6000) < 400, 'gap at the bottom of rep 3');
assert.equal(gh.reps[0].travelCm, undefined); assert.equal(gh.speedLossPct, undefined);
gh = analyze(fr, undefined, 180); // body 160 px nose-to-ankle-ish
assert.match(gh.reps[2].gap.label, /^\w+ \d+ cm off$/, gh.reps[2].gap.label);
for (const r of gh.reps) assert.ok(r.travelCm > 10 && r.upCms > 5 && r.peakCms >= r.upCms, JSON.stringify([r.travelCm, r.upCms, r.peakCms]));
assert.ok(gh.reps[2].travelCm < gh.reps[0].travelCm, 'shallow rep travels less');
assert.ok(Number.isFinite(gh.speedLossPct));
// time warp: ref frames 0..10 onto a rep twice as long at 20..40, anchor shift applied
const lin = { x: [...Array(41).keys()], y: Array(41).fill(0) }, Pw = { sh: lin, el: lin, wr: lin, hip: lin, kn: lin, an: { x: Array(41).fill(0).map((_, i) => i < 20 ? 0 : 7), y: Array(41).fill(0) } };
const g = ghostAt(Pw, Pw.sh.x.map(i => i * 100), { start: 0, end: 10 }, { start: 20, end: 40 }, 30, 'an');
assert.equal(g.j, 5); assert.equal(g.pts.kn.x, 5 + 7); assert.equal(g.pts.an.x, 7);
console.log('ghost ok');

// strong points + drills
import { strongPoints, drills } from './analyze.js';
const half = analyze(run(4, s => squat(s * 0.45)));
const sp = strongPoints(half.reps);
assert.equal(sp.length, 2); assert.ok(!sp.some(p => p.label === 'Depth'), JSON.stringify(sp));
for (const p of sp) assert.ok(p.count === 4 && !/\d/.test(p.text), JSON.stringify(p));
const dr = drills('squat', half.fixes);
assert.equal(dr.length, 3); assert.match(dr[0], /^Pause squats/); assert.equal(new Set(dr).size, 3);
assert.equal(drills('curl', []).length, 3); // clean set: generic only
assert.deepEqual(drills('squat', [{ label: 'Control' }]).slice(0, 2), ['Tempo reps: 3 s down, 1 s pause, 3×6 light', 'Warm-up sets at half weight with the same form, 2×8']); // no duplicate
console.log('report ok');
