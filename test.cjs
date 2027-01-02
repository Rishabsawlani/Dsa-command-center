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
      p.setDefaultNavigationTimeout(30000);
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
      const reviewLabel = p
        .locator("main > .grid article")
        .nth(2)
        .locator("small");
      assert.equal(await reviewLabel.innerText(), "Reviews");
      assert.equal(await p.innerText("#Due"), "Due");
      await p.click("#C");
      assert.equal(await p.innerText("#C"), "C");
      assert.equal(await reviewLabel.innerText(), "Reviews");
      assert.equal(await p.locator(".item .badge").first().innerText(), "C");
      for (const selector of ["#Due", "#C", ".item .badge", "#command"]) {
        assert.equal(
          await p
            .locator(selector)
            .first()
            .evaluate((el) => el.translate),
          false,
        );
      }
      await p.click("#All");
      await fit();
      assert.equal(
        await p.getAttribute('.item a.lc[href*="two-sum/"]', "href"),
        "https://leetcode.com/problems/two-sum/",
      );
      await p.click("#add");
      await p.selectOption("[name=platform]", "GeeksforGeeks");
      await p.fill("[name=title]", "Meeting Rooms II");
      await p.click("dialog .cta");
      const gfg = p.locator(".item").filter({ hasText: "Meeting Rooms II" });
      assert.equal(
        await gfg.locator("a.lc").getAttribute("href"),
        "https://www.geeksforgeeks.org/problems/attend-all-meetings-ii/1",
      );
      await gfg.getByText("Edit").click();
      await p.fill("[name=gfgUrl]", "https://example.org/problems/test");
      await p.click("dialog .cta");
      assert.match(await p.innerText("dialog output"), /GeeksforGeeks/);
      await p.click("#close");
      await p.click("#undo");
      await p.click("dialog .cta");
      await p.click(".daily>summary");
      await p.selectOption("#goal", "1");
      await p.click("#pick1");
      await p.selectOption("[name=category]", "A");
      assert.equal(await p.isVisible("[name=outcome]"), false);
      await p.selectOption("[name=category]", "C");
      assert.match(await p.innerText("#meaning"), /Partial approach/);
      await p.selectOption("[name=category]", "B");
      assert.match(await p.innerText("#meaning"), /implementation issues/);
      await p.selectOption("[name=outcome]", "failed");
      await p.selectOption("[name=mistake]", "Implementation");
      const reviewed = await p.inputValue("dialog [name=date]");
      const scheduled = new Date(
        Date.parse(reviewed.split("-").reverse().join("-")) + 10 * 86400000,
      )
        .toISOString()
        .slice(0, 10)
        .split("-")
        .reverse()
        .join("-");
      await p.click("dialog .cta");
      assert.match(await p.innerText("#streak"), /Today/);
      assert.match(await p.innerText(".daily"), /Goal reached/);
      const two = p.locator(".item").filter({ hasText: "Two Sum" });
      assert.equal(await two.locator(".badge").innerText(), "B");
      assert.ok((await two.innerText()).includes(scheduled));
      assert.match(await two.innerText(), /1 failed/);
      await p.click("#analytics");
      await p.click("#calendar summary");
      await p.click("#earlier");
      await p.click("#now");
      await p.click(
        '[data-day="' + reviewed.split("-").reverse().join("-") + '"]',
      );
      assert.match(await p.innerText("#dayDetail"), /Failed revision 1/);
      await fit();
      await p.click("#analytics");
      await p.click('#sideMenu a[href="#topics"]');
      await p.waitForSelector(".topicCard");
      await fit();
      await p.selectOption("#topicSort", "Lowest mastery");
      await p.fill("#topicSearch", "Array");
      const tag = p.locator('[data-topic="Array"]');
      assert.match(await tag.innerText(), /100%/);
      assert.match(await tag.innerText(), /Mastery/);
      await tag.click();
      await p.click('[data-kind="With failures"]');
      assert.match(await p.innerText(".topicList"), /Two Sum/);
      await fit();
      await p.click("#topicReview1");
      await p.click("#close");
      await p.click('.topicList a[href="#problem/1"]');
      await p.click(".back");
      await p.waitForSelector("#topicDetail");
      await p.click('#sideMenu a[href="#library"]');
      await p.click("#Due");
      assert.equal(
        await p.locator("#dueNow .item").filter({ hasText: "Two Sum" }).count(),
        0,
      );
      assert.ok((await p.innerText("#upcoming")).includes(scheduled));
      await p.click("#undo");
      await p.click("dialog .cta");
      assert.equal(
        await p.locator("#dueNow .item").filter({ hasText: "Two Sum" }).count(),
        1,
      );
      await p.click("#All");
      await p.click("#analytics");
      assert.match(await p.innerText("#metrics"), /Review success/);
      await fit();
      await p.click("#analytics");
      await p.click(".daily>summary");
      await p.click("#add");
      const first = p.locator("dialog [name=first_attempt]");
      assert.match(await first.inputValue(), /^\d{2}-\d{2}-\d{4}$/);
      await first.fill("31-02-2024");
      assert.equal(await first.evaluate((e) => e.checkValidity()), false);
      await first.fill("29-02-2024");
      assert.equal(await first.evaluate((e) => e.checkValidity()), true);
      assert.equal(await p.locator("dialog [name=category]").count(), 0);
      await p.click("#close");
      await p.fill("#command", "Add #42 Trapping Rain Water hard");
      await p.press("#command", "Enter");
      await p.click("dialog .cta");
      assert.equal(await p.locator(".item").count(), 7);
      const row = p.locator(".item").filter({ hasText: "Trapping" });
      assert.equal(await row.locator(".badge").innerText(), "—");
      assert.match(await row.innerText(), /Due —/);
      await p.click("#FirstSolo");
      await fit();
      assert.equal(await p.locator(".item").count(), 3);
      assert.match(await p.locator(".item").first().innerText(), /Trapping/);
      await p.click("#FirstHelp");
      await fit();
      assert.equal(await p.locator(".item").count(), 4);
      assert.match(
        await p.locator(".item").first().innerText(),
        /Merge k Sorted Lists/,
      );
      assert.match(await p.locator(".item").last().innerText(), /Medium/);
      await p.fill("#search", "Trapping");
      assert.equal(await row.count(), 0);
      await p.fill("#search", "");
      await p.click("#Unrevised");
      await fit();
      assert.equal(await p.locator(".item").count(), 7);
      assert.match(await p.locator(".item").last().innerText(), /Trapping/);
      await row.locator("button").last().click();
      assert.equal(await p.inputValue("dialog [name=category]"), "Ungraded");
      await p.selectOption("dialog [name=category]", "A");
      await p.click("dialog .cta");
      assert.equal(await row.count(), 0);
      await p.click("#All");
      assert.equal(await row.locator(".badge").innerText(), "A");
      await p.fill("#search", "Trapping");
      assert.match(await p.innerText("#list"), /1 reviews/);
      let failures = 0;
      for (const [grade, days] of [
        ["A", 45],
        ["A", 60],
        ["A", 75],
        ["A", 90],
        ["B", 10],
        ["A", 30],
        ["B", 10],
        ["B", 10],
        ["C", 7],
        ["C", 7],
        ["B", 10],
        ["C", 7],
        ["A", 30],
      ]) {
        await p.fill("#command", "Revised #42 as " + grade);
        await p.press("#command", "Enter");
        if (grade === "C") {
          failures++;
          assert.equal(await p.isVisible("[name=outcome]"), false);
        }
        if (grade === "B") await p.selectOption("[name=outcome]", "solved");
        const date = await p.inputValue("dialog [name=date]");
        const expected = new Date(
          Date.parse(date.split("-").reverse().join("-")) + days * 86400000,
        )
          .toISOString()
          .slice(0, 10)
          .split("-")
          .reverse()
          .join("-");
        assert.equal(
          await p.innerText("#preview"),
          "Grade " + grade + " · Next review · " + expected,
        );
        await p.click("dialog .cta");
        assert.ok((await row.innerText()).includes(expected));
        assert.ok((await row.innerText()).includes(failures + " failed"));
        assert.equal(await row.locator(".badge").innerText(), grade);
      }
      const settings = async () => {
        await p.click('#sideMenu a[href="#settings"]');
        await p.waitForSelector("#excel");
        await fit();
      };
      const home = async () => {
        await p.click('#sideMenu a[href="#library"]');
        await p.waitForSelector("#search");
      };
      assert.equal(await p.locator("#excel").count(), 0);
      await settings();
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
      await home();
      await p.fill("#search", "");
      assert.equal(await p.locator(".item").count(), 161);
      await settings();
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
        if (selector === "#excel") {
          const downloaded = new (require("exceljs").Workbook)();
          await downloaded.xlsx.load(buffer);
          const firstSheet = downloaded.worksheets[0];
          assert.equal(firstSheet.name, "DSA Tracker");
          assert.equal(firstSheet.rowCount, 162);
          assert.equal(firstSheet.getCell("B2").text, "Sample 1 (B)");
          assert.equal(firstSheet.getCell("F1").text, "Failed Revision 4");
          assert.equal(firstSheet.getCell("M1").text, "Successful Revision 4");
          assert.equal(firstSheet.getCell("I2").numFmt, "dd-mm-yyyy");
          assert.equal(
            firstSheet.getCell("J2").value.toISOString().slice(0, 10),
            "2025-01-05",
          );
          assert.equal(downloaded.getWorksheet("Unrevised").rowCount, 7);
          assert.equal(
            downloaded.getWorksheet("Problems").getCell("B2").value,
            "Sample 1",
          );
        }
        await p.setInputFiles("[type=file]", {
          name: download.suggestedFilename(),
          mimeType: "application/octet-stream",
          buffer,
        });
        await p.waitForSelector("dialog .cta");
        assert.match(await p.innerText("dialog"), /161 problems/);
        await p.click("dialog .cta");
      }
      const sample = {
        lc_number: 208,
        title: "Trie test(A)",
        difficulty: "Medium",
        category: "A",
        legacy: { Problem: "Trie test(A)" },
        first_attempt: "2026-05-09",
        solved_independently: false,
        due_date: null,
        revisions: ["11-24", "11-28", "12-06", "12-19", "12-27"].map(
          (d, i) => ({
            date: "2026-" + d,
            failed: i < 4,
            notes: i < 4 ? "Failed Revision " + ((i % 2) + 1) : "Revision 1",
          }),
        ),
      };
      await p.setInputFiles("[type=file]", {
        name: "example.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify([sample])),
      });
      await p.click("dialog .cta");
      await home();
      await p.fill("#search", "Trie test");
      assert.doesNotMatch(await p.innerText("#list"), /Trie test\(A\)/);
      assert.equal(await p.innerText(".item .badge"), "A");
      await p.click('.item a[href^="#"]');
      await p.waitForSelector(".timeline");
      await fit();
      assert.deepEqual(await p.locator(".timeline li b").allTextContents(), [
        "First attempt",
        "Failed revision 1",
        "Failed revision 2",
        "Failed revision 3",
        "Failed revision 4",
        "Successful revision 1",
      ]);
      await p.click("#log");
      await p.click("#close");
      await p.goBack();
      await p.waitForSelector("#search");
      assert.equal(await p.inputValue("#search"), "Trie test");
      await settings();
      const fixtures = ["A", "B", "C"].flatMap((category, i) =>
        [0, 1].map((j) => ({
          ...sample,
          category,
          lc_number: 3000 + i * 2 + j,
          title: "Ordering " + j,
          first_attempt: j ? "2025-02-01" : "2025-01-01",
          revisions: j
            ? [{ date: "2025-03-10" }]
            : [{ date: "2025-04-15", failed: true }, { date: "2025-01-20" }],
        })),
      );
      await p.setInputFiles("[type=file]", {
        name: "dates.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(fixtures)),
      });
      await p.click("dialog .cta");
      await home();
      await p.fill("#search", "Ordering");
      for (const grade of ["A", "B", "C"]) {
        await p.click("#" + grade);
        const items = p.locator(".item");
        assert.equal(await items.count(), 2);
        assert.match(await items.first().innerText(), /Ordering 1/);
        assert.match(
          await items.last().innerText(),
          /Last reviewed · 15-04-2025/,
        );
      }
      await p.click("#All");
      assert.match(await p.locator(".item").first().innerText(), /Ordering 1/);
      await p.fill("#search", "Trie test");
      await p.click(".item button.link");
      p.once("dialog", (d) => d.accept());
      await p.click("#delete");
      assert.equal(await p.locator(".item").count(), 0);
      await p.click("#undo");
      await p.click("dialog .cta");
      assert.equal(await p.locator(".item").count(), 1);
      await p.click('#sideMenu a[href="#blind"]');
      await p.waitForSelector("#startClock");
      assert.equal(await p.locator(".badge").count(), 0);
      await fit();
      await p.click("#startClock");
      await p.waitForFunction(
        () => document.querySelector("#watch").textContent !== "00:00:00",
      );
      await p.click("#finish");
      await p.selectOption("[name=category]", "C");
      await p.selectOption("[name=mistake]", "Edge cases");
      await p.click("#close");
      await p.click("#finish");
      await p.selectOption("[name=category]", "C");
      await p.selectOption("[name=mistake]", "Edge cases");
      await p.click("dialog .cta");
      await p.waitForSelector(".timeline");
      assert.match(await p.innerText(".timeline"), /Mistake · Edge cases/);
      assert.match(await p.innerText(".timeline"), /Blind practice · 00:/);
      await p.click('#sideMenu a[href="#weekly"]');
      await p.waitForSelector(".weekly");
      await fit();
      assert.match(await p.innerText(".weekly"), /Edge cases/);
      await p.click("#olderWeek");
      await p.click("#thisWeek");
      await p.click("#undo");
      await p.click("dialog .cta");
      assert.doesNotMatch(await p.innerText(".weekly"), /Edge cases/);
      await p.click("#exit");
      console.log(width, "passed");
    }
  } finally {
    await b.close();
  }
})();
