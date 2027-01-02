const { gradeHistory } = require("./insights.cjs");
const intervals = { A: 30, B: 10, C: 7 };

// Prior reviews are chronological and exclude the attempt being scheduled.
function reviewDays(grade, prior = []) {
  let days = intervals[grade];
  if (grade === "A") {
    for (let i = prior.length - 1; i >= 0; i--) {
      if (prior[i].category !== "A" || prior[i].failed) break;
      days += 15;
    }
  }
  return days;
}

// Dates are local calendar days. ISO strings compare chronologically.
function streak(rows, today, shift) {
  const days = new Set(
    rows
      .flatMap((r) => [r.first_attempt, ...r.revisions.map((x) => x.date)])
      .filter((d) => d && d <= today),
  );
  let best = 0,
    run = 0,
    prev;
  for (const date of [...days].sort()) {
    run = prev && shift(prev, 1) === date ? run + 1 : 1;
    best = Math.max(best, run);
    prev = date;
  }
  const active = days.has(today);
  let current = 0;
  for (let d = active ? today : shift(today, -1); days.has(d); d = shift(d, -1))
    current++;
  return { active, current, best };
}
function plan(rows, today, goal, attempts, next) {
  const candidates = [];
  let done = 0;
  for (const r of rows) {
    const events = attempts(r),
      last = events.at(-1);
    if (events.some((x) => x.date === today)) {
      done++;
      continue;
    }
    if (r.due_date > today || last?.date >= today || r.first_attempt >= today)
      continue;
    const date = last?.date || r.first_attempt;
    if (!date && !r.due_date) continue;
    if (
      !r.due_date &&
      last &&
      r.category &&
      next(date, r.category, gradeHistory(r, events).slice(0, -1)) > today
    )
      continue;
    const rank = !last
      ? 0
      : r.category !== "A"
        ? 1
        : ({ Hard: 2, Medium: 3, Easy: 4 }[r.difficulty] ?? 4);
    const reason = !last
      ? "Never reviewed"
      : (r.category || "Ungraded") +
        " · " +
        (r.difficulty || "Unknown") +
        " · " +
        (r.due_date ? "Due" : "Last reviewed");
    candidates.push({
      r,
      reason,
      rank,
      date: !last ? date || r.due_date : r.due_date || date,
    });
  }
  candidates.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.date.localeCompare(b.date) ||
      a.r.lc_number - b.r.lc_number,
  );
  return { done, picks: candidates.slice(0, Math.max(0, goal - done)) };
}
module.exports = { plan, streak, intervals, reviewDays };
