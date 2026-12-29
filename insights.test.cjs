const assert = require("node:assert/strict");
const { mastery, week } = require("./insights.cjs");
const rows = [
  {
    lc_number: 1,
    first_attempt: "2025-12-25",
    revisions: [
      { date: "2025-12-28", failed: true, category: "C" },
      {
        date: "2025-12-29",
        failed: false,
        category: "B",
        mistake: "Implementation",
        seconds: 85,
      },
      { date: "2025-12-29", failed: true, category: "C" },
      { date: "2026-01-01", failed: false, category: "A" },
      { date: "2026-01-02", failed: true, category: "B" },
    ],
  },
  { lc_number: 2, first_attempt: "2026-01-01", revisions: [] },
];
const events = (r) => r.revisions;
const before = JSON.stringify(rows);
const w = week(rows, events, "2025-12-29", "2026-01-01");
assert.deepEqual(
  [
    w.added,
    w.reviewed,
    w.reviews,
    w.successful,
    w.failed,
    w.days,
    w.up,
    w.down,
    w.seconds,
  ],
  [1, 1, 3, 2, 1, 2, 2, 1, 85],
);
assert.deepEqual(
  w.mistakes.map((x) => x[0]),
  ["Implementation", "Untagged failure"],
);
assert.equal(mastery(rows, events, "2026-01-01"), 40);
assert.equal(mastery(rows, events, "2026-01-02"), 5);
assert.equal(mastery([rows[1]], events, "2026-01-02"), 0);
assert.equal(
  mastery(
    [{ revisions: [{ date: "2025-01-01", failed: false, category: "B" }] }],
    events,
    "2026-01-01",
  ),
  0,
);
for (const category of ["B", "C"]) {
  for (const failed of [true, false]) {
    const revision = { date: "2026-01-01", category, failed };
    assert.equal(
      mastery(
        [{ revisions: [revision, revision, revision] }],
        events,
        revision.date,
      ),
      0,
    );
  }
}
assert.equal(
  mastery(
    [{ revisions: [{ date: "2026-01-01", failed: false }] }],
    events,
    "2026-01-01",
  ),
  0,
);
assert.equal(JSON.stringify(rows), before);
console.log(
  "Week boundaries, mistakes, timer, mastery and read-only checks passed",
);
const today = "2026-01-02";
const old = {
  category: "A",
  legacy: { Problem: "Trie(A)" },
  revisions: [
    { date: "2025-10-01", failed: true },
    { date: today, failed: false },
  ],
};
const saved = JSON.stringify(old);
assert.equal(mastery([old], events, today), 80);
assert.equal(JSON.stringify(old), saved);
for (const category of ["B", "C"])
  assert.equal(mastery([{ ...old, legacy: {}, category }], events, today), 0);
assert.equal(mastery([{ ...old, revisions: [] }], events, today), 0);
assert.equal(
  mastery(
    [
      {
        ...old,
        category: "B",
        revisions: [
          ...old.revisions,
          { date: today, category: "B", failed: false },
        ],
      },
    ],
    events,
    today,
  ),
  10,
);
assert.equal(
  mastery(
    [{ ...old, revisions: [{ date: today, category: "A" }] }],
    events,
    today,
  ),
  80,
);
console.log("Imported grade scoring and history preservation passed");
const untouched = Array.from({ length: 9 }, () => ({ revisions: [] }));
assert.equal(mastery([old, ...untouched], events, today), 8);
assert.equal(mastery(untouched, events, today), 0);
assert.equal(mastery([], events, today), null);
const promoted = {
  legacy: { Problem: "Two Sum" },
  category: "B",
  revisions: [
    { date: "2025-11-01", failed: false },
    { date: "2026-01-02", previousGrade: "A", category: "B", failed: true },
  ],
};
const savedHistory = JSON.stringify(promoted);
assert.equal(mastery([promoted], events, today), 10);
assert.equal(week([promoted], events, today, today).down, 1);
assert.equal(
  week(
    [
      {
        ...promoted,
        legacy: { Problem: "Original(C)" },
        revisions: [promoted.revisions[0], { date: today, category: "B" }],
      },
    ],
    events,
    today,
    today,
  ).up,
  1,
);
assert.equal(JSON.stringify(promoted), savedHistory);
console.log("Imported grade transitions passed");
