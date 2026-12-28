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
    let rank, reason;
    if (r.due_date) {
      rank = 0;
      reason = r.due_date === today ? "Due today" : "Overdue";
    } else if (!date) continue;
    else if (last && r.category && next(date, r.category) > today) continue;
    else if (last?.failed) {
      rank = 1;
      reason = "Last review failed";
    } else if (!last) {
      rank = 2;
      reason = "Never reviewed";
    } else {
      rank = 2;
      reason = "Last reviewed";
    }
    candidates.push({ r, reason, rank, date: r.due_date || date });
  }
  candidates.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.date.localeCompare(b.date) ||
      a.r.lc_number - b.r.lc_number,
  );
  return { done, picks: candidates.slice(0, Math.max(0, goal - done)) };
}
module.exports = { plan, streak };
