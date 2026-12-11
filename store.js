// Routine + set log logic. Pure: takes and returns plain arrays, so node can test it.
// plan: [{ ex, sets, reps }]   log: [{ id, day: 'YYYY-MM-DD', ex, reps, weight, unit, score }]

export const today = (d = new Date()) => d.toLocaleDateString('en-CA'); // local YYYY-MM-DD
const KG = { kg: 1, lb: 0.45359237 };
export const convert = (w, from, to) => Math.round(w * KG[from] / KG[to] * 10) / 10;

// How far through today's routine. The same exercise twice in a plan fills in order.
export function planProgress(plan, log, day) {
  const left = {};
  for (const s of log) if (s.day === day && s.ex) left[s.ex] = (left[s.ex] || 0) + 1;
  const items = plan.map(p => {
    const done = Math.min(p.sets, left[p.ex] || 0);
    left[p.ex] = (left[p.ex] || 0) - done;
    return { ...p, done };
  });
  const current = items.find(i => i.done < i.sets) || null;
  return { items, current, setsDone: items.reduce((s, i) => s + i.done, 0), setsTotal: items.reduce((s, i) => s + i.sets, 0) };
}

export const lastWeight = (log, ex, skipId) => [...log].reverse().find(s => s.ex === ex && s.id !== skipId && s.weight)?.weight ?? '';

// Newest day first; inside a day, exercises in the order they were first done.
export function byDay(log) {
  const days = new Map();
  for (const s of log) {
    if (!days.has(s.day)) days.set(s.day, new Map());
    const g = days.get(s.day);
    if (!g.has(s.ex)) g.set(s.ex, []);
    g.get(s.ex).push(s);
  }
  return [...days].sort((a, b) => b[0].localeCompare(a[0])).map(([day, g]) => ({ day, groups: [...g].map(([ex, sets]) => ({ ex, sets })) }));
}

// One point per day for one exercise: top weight (in `unit`), best reps, average form score.
export function trend(log, ex, unit) {
  const days = new Map();
  for (const s of log) if (s.ex === ex) (days.get(s.day) || days.set(s.day, []).get(s.day)).push(s);
  return [...days].sort((a, b) => a[0].localeCompare(b[0])).map(([day, sets]) => {
    const scored = sets.filter(s => s.score != null);
    return {
      day,
      weight: Math.max(0, ...sets.filter(s => s.weight).map(s => convert(+s.weight, s.unit || unit, unit))),
      reps: Math.max(...sets.map(s => s.reps)),
      score: scored.length ? Math.round(scored.reduce((a, s) => a + s.score, 0) / scored.length) : null,
    };
  });
}

// Which analyzer (if any) grades an exercise, by name. Works for free-exercise-db names and our own.
// ponytail: name regex, so "Handstand Push-Ups" counts as a push-up; add an explicit map if that bites.
const FORM = [['pullup', /(pull|chin)-?ups?\b/i], ['pushup', /push-?ups?\b/i], ['deadlift', /deadlift/i],
  ['squat', /squat/i], ['press', /(shoulder|overhead|military|push) press/i], ['curl', /curl/i]];
export const formKey = name => /leg curl|wrist|jump|pulldown/i.test(name) ? null : FORM.find(([, r]) => r.test(name))?.[0] ?? null;
