// Isolated browser test. All API calls are intercepted, including sign-in.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 375, height: 850 } });
    p.setDefaultTimeout(6000);
    const sample = {
      lc_number: 42,
      title: "Test record",
      category: null,
      difficulty: "Hard",
      legacy: {},
      revisions: [],
      first_attempt: "2025-01-01",
      due_date: null,
      solved_independently: false,
    };
    const changes = [];
    await p.route("**/*", (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin === "http://127.0.0.1:8022") return route.continue();
      const send = (json) =>
        route.fulfill({
          json,
          headers: { "Access-Control-Allow-Origin": "*" },
        });
      if (url.pathname === "/auth/v1/token")
        return send({
          access_token: "example",
          refresh_token: "example",
          token_type: "bearer",
          expires_in: 3600,
          user: { id: "test-owner", email: "test@example.invalid" },
        });
      if (req.method() !== "GET")
        changes.push(req.method() + " " + url.pathname);
      if (url.pathname === "/rest/v1/dsa_snapshots")
        return send(
          url.searchParams.has("saved_on")
            ? { problems: [sample] }
            : [{ saved_on: "2025-01-01", total: 1 }],
        );
      if (url.pathname === "/rest/v1/dsa_push") return send([]);
      if (url.pathname === "/rest/v1/problems") return send([sample]);
      return route.abort();
    });
    await p.addInitScript(() => {
      const registration = {
        pushManager: {
          getSubscription: async () => null,
          subscribe: async () => {
            if (!window.triedPush) {
              window.triedPush = true;
              throw Error("push service error");
            }
            return {
              endpoint: "https://example.invalid",
              toJSON: () => ({ keys: {} }),
            };
          },
        },
        showNotification: async () => {
          window.testAlert = true;
        },
      };
      Object.defineProperty(navigator, "serviceWorker", {
        value: {
          register: async () => registration,
          ready: Promise.resolve(registration),
        },
      });
      window.Notification.requestPermission = async () => "granted";
    });
    await p.goto("http://127.0.0.1:8022");
    await p.fill("[name=email]", "test@example.invalid");
    await p.fill("[name=password]", "sample-test");
    await p.click("form .cta");
    await p.click('#sideMenu a[href="#settings"]');
    const external = [];
    p.context().on("request", (req) => {
      if (new URL(req.url()).hostname !== "127.0.0.1")
        external.push(new URL(req.url()).hostname);
    });
    const [demo] = await Promise.all([
      p.context().waitForEvent("page"),
      p.click(".demoLink"),
    ]);
    await demo.waitForSelector("#add");
    assert.equal(await demo.locator(".item").count(), 6);
    await demo.fill("#command", "Add #42 Trapping Rain Water hard");
    await demo.press("#command", "Enter");
    await demo.click("dialog .cta");
    assert.equal(await demo.locator(".item").count(), 7);
    await demo.reload();
    await demo.waitForSelector("#add");
    assert.equal(await demo.locator(".item").count(), 6);
    assert.deepEqual(external, []);
    await demo.close();
    await p.click("#refresh");
    await p.click("#password");
    await p.click("#close");
    await p.click("#snapshots");
    await p.click("#recover0");
    await p.waitForSelector("dialog .cta");
    assert.match(await p.innerText("dialog"), /Confirm restore/);
    await p.click("#close");
    assert.deepEqual(changes, []);
    await p.click("#snapshots");
    await p.click("#recover0");
    await p.click("dialog .cta");
    await p.waitForSelector("dialog", { state: "hidden" });
    assert.deepEqual(changes, ["POST /rest/v1/problems"]);
    await p.evaluate(() => (location.hash = "#reminders"));
    await p.waitForSelector("dialog .cta");
    assert.match(await p.innerText("dialog"), /Daily reminders/);
    await p.click("dialog .cta");
    await p.waitForSelector('dialog .cta:text("Retry")');
    assert.match(await p.innerText("dialog output"), /push service error/);
    const download = p.waitForEvent("download");
    await p.click("#calendarFile");
    const file = await download;
    assert.match(
      require("fs").readFileSync(await file.path(), "utf8"),
      /RRULE:FREQ=DAILY/,
    );
    await p.click("dialog .cta");
    await p.waitForFunction(() => window.testAlert === true);
    assert.equal(changes.at(-1), "POST /rest/v1/dsa_push");
    console.log("Mock notification activation passed");
    console.log("Mock backup preview, cancel and explicit restore passed");
  } finally {
    await browser.close();
  }
})();
