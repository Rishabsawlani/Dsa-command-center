const assert = require("node:assert/strict");
const { groupTopics, summarize } = require("./topics.cjs");
const rows = [
  {
    lc_number: 1,
    title: "Two Sum",
    revisions: [{ failed: false }, { failed: true }, { failed: true }],
  },
  { lc_number: 53, title: "Maximum Subarray", revisions: [] },
  {
    lc_number: 1000040,
    title: "Longest Substring with K Uniques",
    legacy: { "LeetCode #": "N/A" },
    revisions: [],
  },
];
const groups = groupTopics(rows, (r) => r.revisions);
const arrays = groups.find((g) => g.name === "Array");
assert.deepEqual(
  summarize(arrays.list, (r) => r.revisions),
  { total: 2, reviewed: 1, unrevised: 1, reviews: 3, failures: 2, success: 1 },
);
assert.equal(groups.find((g) => g.name === "Hash Table").total, 2);
assert.equal(groups.find((g) => g.name === "Sliding Window").unrevised, 1);
assert.equal(
  groups.find((g) => g.name === "Dynamic Programming").kind,
  "Approaches",
);
console.log("Topic counts verified");
