const reasons = [
  "Approach or logic",
  "Implementation",
  "Edge cases",
  "Time or space complexity",
  "Forgot the algorithm",
  "Syntax or language",
  "Other",
];
function week(rows, attempts, start, end) {
  const inside = (d) => d >= start && d <= end;
  const active = new Set(),
    mistakes = new Map(),
    reviewed = new Set();
  let added = 0,
    reviews = 0,
    successful = 0,
    up = 0,
    down = 0,
    seconds = 0,
    timed = 0;
  for (const r of rows) {
    if (inside(r.first_attempt)) {
      active.add(r.first_attempt);
      added++;
    }
    let previous = null;
    for (const x of attempts(r)) {
      if (inside(x.date)) {
        active.add(x.date);
        reviewed.add(r.lc_number);
        reviews++;
        if (!x.failed) successful++;
        if (x.category && previous) {
          if (x.category < previous) up++;
          if (x.category > previous) down++;
        }
        if (x.mistake || x.failed) {
          const reason = x.mistake || "Untagged failure";
          if (!mistakes.has(reason)) mistakes.set(reason, []);
          mistakes.get(reason).push({ r, x });
        }
        if (Number.isFinite(x.seconds) && x.seconds >= 0) {
          seconds += x.seconds;
          timed++;
        }
      }
      previous = x.category || null;
    }
  }
  return {
    added,
    reviews,
    successful,
    failed: reviews - successful,
    reviewed: reviewed.size,
    days: active.size,
    up,
    down,
    seconds,
    timed,
    mistakes: [...mistakes].sort((a, b) => b[1].length - a[1].length),
  };
}
// Only explicit grades count. Never infer a grade from a historical outcome.
function mastery(list, attempts, today) {
  let count = 0,
    sum = 0;
  for (const r of list) {
    const history = attempts(r).filter((e) => e.date && e.date <= today);
    const graded = (e) => ["A", "B", "C"].includes(e.category);
    const events = history.filter(graded);
    // The original title preserves the imported grade after later reviews.
    // Count it once, before the first explicitly graded review.
    const first = history.findIndex(graded);
    const original = history
      .slice(0, first < 0 ? history.length : first)
      .at(-1);
    const marker = r.legacy?.Problem?.match?.(/\(([ABC])\)\s*$/)?.[1];
    const initial = events.length ? marker : (r.category ?? marker);
    if (original && ["A", "B", "C"].includes(initial))
      events.unshift({ date: original.date, category: initial });
    if (!events.length) continue;
    const last = events.at(-1),
      recent = events.slice(-3);
    const quality = last.category === "A" ? 1 : 0;
    const consistency = recent.filter((x) => x.category === "A").length / 3;
    const age = Math.max(
      0,
      (Date.parse(today) - Date.parse(last.date)) / 86400000,
    );
    const freshness =
      !quality || !Number.isFinite(age) ? 0 : Math.max(0, 1 - age / 90);
    sum += 50 * quality + 30 * consistency + 20 * freshness;
    count++;
  }
  return count ? Math.round(sum / count) : null;
}
module.exports = { week, mastery, reasons };
