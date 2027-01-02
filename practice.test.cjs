const assert = require("node:assert/strict");
const { plan, streak } = require("./practice.cjs");
const shift = (d, n) =>
  new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
const today = "2026-01-02";
const practice = [
  {
    first_attempt: "2025-12-30",
    revisions: [{ date: "2025-12-31", failed: true }, { date: "2025-12-31" }],
  },
  { first_attempt: "2026-01-01", revisions: [] },
];
assert.deepEqual(streak(practice, today, shift), {
  active: false,
  current: 3,
  best: 3,
});
practice[1].revisions.push({ date: today, failed: true });
assert.deepEqual(streak(practice, today, shift), {
  active: true,
  current: 4,
  best: 4,
});
assert.deepEqual(streak(practice, "2026-01-04", shift), {
  active: false,
  current: 0,
  best: 4,
});
assert.deepEqual(
  streak([{ first_attempt: today, revisions: [] }], today, shift),
  { active: true, current: 1, best: 1 },
);
const rows = [
  { due_date: "2026-01-03" },
  { due_date: today },
  { due_date: "2025-12-31" },
  { revisions: [{ date: "2025-12-01", failed: true }] },
  { first_attempt: "2025-05-01" },
  { first_attempt: today },
  { category: "A", revisions: [{ date: "2025-12-27" }] },
  { revisions: [{ date: today }, { date: today }] },
].map((r, i) => ({
  lc_number: i,
  first_attempt: "2025-08-01",
  revisions: [],
  ...r,
}));
const result = plan(
  rows,
  today,
  5,
  (r) => r.revisions,
  (d) => shift(d, 30),
);
assert.equal(result.done, 1);
assert.deepEqual(
  result.picks.map((x) => x.r.lc_number),
  [4, 1, 2, 3],
);
console.log("Streak and plan checks passed");

const priorities = [
  "A Easy",
  "A Medium",
  "A Hard",
  "C Easy",
  "B Easy",
  "A Easy",
  "A Hard",
].map((item, i) => {
  const [category, difficulty] = item.split(" ");
  return {
    lc_number: i,
    category,
    difficulty,
    first_attempt: "2025-03-01",
    revisions: i === 5 ? [] : [{ date: "2025-06-0" + (i + 1) }],
    due_date: i === 6 ? "2026-01-04" : null,
  };
});
const ordered = plan(
  priorities,
  today,
  6,
  (r) => r.revisions,
  (d) => shift(d, 30),
);
assert.deepEqual(
  ordered.picks.map((p) => p.r.lc_number),
  [5, 3, 4, 2, 1, 0],
);

const { reviewDays } = require("./practice.cjs");
const { gradeHistory } = require("./insights.cjs");
const history = (grades) => [...grades].map((category) => ({ category }));
assert.deepEqual(
  [0, 1, 2, 3, 4, 5].map((n) => reviewDays("A", history("A".repeat(n)))),
  [30, 45, 60, 75, 90, 105],
);
assert.equal(reviewDays("B", history("AAA")), 10);
assert.equal(reviewDays("C", history("AAA")), 7);
assert.equal(reviewDays("A", history("AAB")), 30);
assert.equal(reviewDays("A", history("AACA")), 45);
assert.equal(reviewDays("A", gradeHistory({ category: "A" }, [{}, {}])), 45);
assert.equal(reviewDays("A", gradeHistory({ category: "A" }, [])), 30);
const unscheduled = {
  category: "A",
  revisions: [
    { date: "2026-01-01", category: "A" },
    { date: "2026-01-31", category: "A" },
  ],
};
const picks = (date) =>
  plan(
    [unscheduled],
    date,
    1,
    (r) => r.revisions,
    (d, g, prior) => shift(d, reviewDays(g, prior)),
  ).picks.length;
assert.equal(picks("2026-03-16"), 0);
assert.equal(picks("2026-03-17"), 1);
unscheduled.due_date = "2026-03-02";
assert.equal(picks("2026-03-02"), 1);
