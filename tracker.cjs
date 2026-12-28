function parseMaster(book, next) {
  const sheet = book.getWorksheet("DSA Tracker");
  if (!sheet || sheet.getCell("E1").text !== "LeetCode #") return null;
  const audit = book
    .getWorksheet("Audit Notes")
    ?.getSheetValues()
    .slice(1)
    .map((row) => row.slice(1));
  const data = [];
  function dates(v) {
    if (v instanceof Date) return [v.toISOString().slice(0, 10)];
    return Array.from(
      String(v).matchAll(/(\d{1,2})[-/](\d{1,2})[-/](\d{4}|\d{2})/g),
      ([, d, m, y]) => {
        const date =
          y.padStart(4, "20") +
          "-" +
          m.padStart(2, "0") +
          "-" +
          d.padStart(2, "0");
        if (new Date(date).toISOString().slice(0, 10) !== date)
          throw Error("Invalid date " + date);
        return date;
      },
    );
  }
  sheet.eachRow((row, i) => {
    if (i === 1) return;
    const legacy = {};
    for (let j = 1; j <= 11; j++)
      legacy[sheet.getRow(1).getCell(j).text] = row.getCell(j).value;
    if (i === 2 && audit) legacy.audit = audit;
    const id = legacy["LeetCode #"],
      number = id === "N/A" ? 1000000 + Number(legacy.Index) : Number(id);
    const revisions = [];
    for (let key of [
      "Failed Revision 1",
      "Failed Revision 2",
      "Revision 1",
      "Revision 2",
      "Revision 3",
    ]) {
      const failed = key.startsWith("Failed");
      for (let date of dates(legacy[key]))
        revisions.push({ date, failed, notes: key });
    }
    revisions.sort((a, b) => a.date.localeCompare(b.date));
    const first = dates(legacy["First Attempt Date"])[0],
      solo = /^yes$/i.test(legacy["Did by my own in first attempt"]);
    const marker = legacy.Problem.match(/\(([ABC])\)\s*$/)?.[1];
    const category = marker ?? null;
    data.push({
      lc_number: number,
      title: legacy.Problem,
      category,
      difficulty: legacy.Difficulty,
      first_attempt: first,
      solved_independently: solo,
      revisions,
      legacy,
      due_date: null,
    });
  });
  return data;
}
module.exports = parseMaster;
