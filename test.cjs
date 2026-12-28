const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (let width of [375, 1440]) {
      let p = await b.newPage({ viewport: { width, height: 850 } });
      p.setDefaultTimeout(5000);
      p.on("pageerror", (e) => console.log(e.message));
      await p.goto(process.argv[2] || "http://127.0.0.1:8021");
      const fit = async () =>
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      await p.waitForSelector("#demo");
      await fit();
      await p.click("#demo");
      await fit();
      await p.click("#add");
      assert.equal(await p.locator("dialog [name=category]").count(), 0);
      await p.click("#close");
      await p.fill("#command", "Add #42 Trapping Rain Water hard");
      await p.press("#command", "Enter");
      await p.click("dialog .cta");
      assert.equal(await p.locator(".item").count(), 7);
      const row = p.locator(".item").filter({ hasText: "Trapping" });
      assert.equal(await row.locator(".badge").innerText(), "—");
      assert.match(await row.innerText(), /Due —/);
      await row.locator("button").last().click();
      assert.equal(await p.inputValue("dialog [name=category]"), "Ungraded");
      await p.selectOption("dialog [name=category]", "A");
      await p.click("dialog .cta");
      assert.equal(await row.locator(".badge").innerText(), "A");
      await p.fill("#search", "Trapping");
      assert.match(await p.innerText("#list"), /1 reviews/);
      const book = new (require("exceljs").Workbook)();
      const tracker = book.addWorksheet("Practice");
      tracker.addRow([
        "LC Number",
        "Problem Name",
        "Difficulty",
        "Category",
        "First Attempt",
        "Revision 1",
      ]);
      for (let i = 1; i <= 154; i++)
        tracker.addRow([
          1000 + i,
          "Sample " + i,
          "Medium",
          "B",
          "2025-01-02",
          "2025-01-05",
        ]);
      await p.setInputFiles("[type=file]", {
        name: "sample.xlsx",
        mimeType: "application/octet-stream",
        buffer: await book.xlsx.writeBuffer(),
      });
      await p.waitForSelector("dialog .cta");
      assert.match(await p.innerText("dialog"), /154 problems/);
      await p.click("dialog .cta");
      await p.fill("#search", "");
      assert.equal(await p.locator(".item").count(), 161);
      for (let selector of ["#excel", "#backup"]) {
        let [download] = await Promise.all([
          p.waitForEvent("download"),
          p
            .click(selector)
            .then(async () =>
              console.log(selector, await p.innerText("body>output")),
            ),
        ]);
        let buffer = require("fs").readFileSync(await download.path());
        await p.setInputFiles("[type=file]", {
          name: download.suggestedFilename(),
          mimeType: "application/octet-stream",
          buffer,
        });
        await p.waitForSelector("dialog .cta");
        assert.match(await p.innerText("dialog"), /161 problems/);
        await p.click("dialog .cta");
      }
      await p.click("#exit");
      console.log(width, "passed");
    }
  } finally {
    await b.close();
  }
})();
