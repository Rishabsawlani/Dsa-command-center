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
    for (const x of gradeHistory(r, attempts(r))) {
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
// Read-only projection. Keep the original workbook and review events intact.
function gradeHistory(r, history) {
  const valid = (g) => ["A", "B", "C"].includes(g);
  const first = history.findIndex((x) => valid(x.category));
  const index = (first < 0 ? history.length : first) - 1;
  if (index < 0) return history;
  const marker = r.legacy?.Problem?.match?.(/\(([ABC])\)\s*$/)?.[1];
  const initial =
    first < 0
      ? (r.category ?? marker)
      : (history[first].previousGrade ?? marker);
  if (!valid(initial)) return history;
  return history.map((x, i) => (i === index ? { ...x, category: initial } : x));
}
function mastery(list, attempts, today) {
  let sum = 0;
  for (const r of list) {
    const events = gradeHistory(r, attempts(r)).filter(
      (e) => e.date && e.date <= today && ["A", "B", "C"].includes(e.category),
    );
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
  }
  return list.length ? Math.round(sum / list.length) : null;
}
module.exports = { week, mastery, reasons, gradeHistory };
