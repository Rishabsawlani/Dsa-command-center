const { tags, ids } = require("./catalog.json");
const structures = new Set(
  "Array|Hash Table|String|Linked List|Doubly-Linked List|Matrix|Stack|Queue|Monotonic Stack|Monotonic Queue|Heap (Priority Queue)|Tree|Binary Tree|Binary Search Tree|Trie|Graph Theory|Union-Find|Ordered Set|Segment Tree|Binary Indexed Tree|Suffix Array|Suffix Tree|Sparse Table|Treap|K-D Tree|Splay Tree|Cartesian Tree|Palindromic Tree|Li Chao Tree|Persistent Data Structure".split(
    "|",
  ),
);
const extras = [
  [/segregate 0s and 1s/, ["Array", "Two Pointers"]],
  [/maximum sum subarray with size k/, ["Array", "Sliding Window"]],
  [
    /longest substring with k uniques/,
    ["String", "Hash Table", "Sliding Window"],
  ],
  [/minimum sum subarray/, ["Array", "Dynamic Programming"]],
  [/almost sorted array/, ["Array", "Binary Search"]],
  [/overlapping intervals/, ["Array", "Sorting", "Intervals"]],
  [
    /meeting rooms (ii|2)|maximum cpu load|employee free time/,
    ["Intervals", "Heap (Priority Queue)", "Sorting"],
  ],
];
function topics(r) {
  const name = r.title.toLowerCase().replace(/\s+/g, " ");
  const result = new Set(
    r.legacy?.["LeetCode #"] === "N/A"
      ? []
      : (ids[r.lc_number] || []).map((n) => tags[n]),
  );
  if (!result.size)
    for (const tag of extras.find(([pattern]) => pattern.test(name))?.[1] || [])
      result.add(tag);
  if (/\bintervals?\b/.test(name)) result.add("Intervals");
  return result.size ? [...result] : ["Unclassified"];
}
function summarize(list, attempts) {
  let reviewed = 0,
    failures = 0,
    reviews = 0;
  for (const r of list) {
    const all = attempts(r);
    if (all.length) reviewed++;
    reviews += all.length;
    failures += all.filter((x) => x.failed).length;
  }
  return {
    total: list.length,
    reviewed,
    unrevised: list.length - reviewed,
    reviews,
    failures,
    success: reviews - failures,
  };
}
function groupTopics(rows, attempts) {
  const groups = new Map();
  for (const r of rows)
    for (const name of topics(r)) {
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(r);
    }
  return [...groups].map(([name, list]) => ({
    name,
    list,
    kind: structures.has(name)
      ? "Data structures"
      : name === "Unclassified"
        ? "Other"
        : "Approaches",
    ...summarize(list, attempts),
  }));
}
module.exports = { groupTopics, summarize };
