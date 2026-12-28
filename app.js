import parseMaster from "./tracker.cjs";
import { createClient } from "@supabase/supabase-js";
import Excel from "exceljs";
import config from "./config.json";
const db = createClient(config.url, config.key),
  $ = (s) => document.querySelector(s),
  main = $("main"),
  nav = $("nav"),
  modal = $("dialog");
let user,
  rows = [],
  filter = "All",
  timer,
  demo = false,
  query = "";
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const day = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const shift = (s, n) => {
  let d = new Date(s + "T12:00");
  d.setDate(d.getDate() + n);
  return day(d);
};
const intervals = { A: 30, B: 10, C: 7 };
const next = (date, grade) => shift(date, intervals[grade]);
const due = (r) => r.due_date && r.due_date <= day();
const check = (r) => {
  if (r.error) throw r.error;
  return r.data;
};
function note(s) {
  let o = $("body>output");
  o.hidden = false;
  o.textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => (o.hidden = true), 6500);
}
function safe(fn) {
  return async (e) => {
    e?.preventDefault();
    let b = e?.submitter || e?.currentTarget;
    if (b) b.disabled = true;
    try {
      await fn(e);
    } catch (err) {
      if (modal.open) $("dialog output").textContent = err.message;
      else note(err.message);
    } finally {
      if (b) b.disabled = false;
    }
  };
}
const click = (id, fn) => ($("#" + id).onclick = safe(fn));
const btn = (id, label, c = "") =>
  '<button class="' + c + '" id="' + id + '">' + label + "</button>";
function heat(data) {
  return (
    '<div class="heat">' +
    Array.from({ length: 210 }, (_, i) => {
      let date = shift(day(), i - 209),
        n = data
          ? data.filter((r) => r.first_attempt === date).length +
            data.flatMap((r) => r.revisions).filter((x) => x.date === date)
              .length
          : Math.floor((Math.sin(i * 367) + 1) * 2.4);
      return (
        '<i title="' +
        date +
        " · " +
        n +
        '" style="background:' +
        ["#242b31", "#29412c", "#436937", "#7db849", "#b0f76b"][
          Math.min(4, n)
        ] +
        '"></i>'
      );
    }).join("") +
    "</div>"
  );
}
function login(create = false) {
  nav.innerHTML = btn("demo", "Try demo ↗", "link");
  main.innerHTML = `<section class="login"><div><aside>01 / PRACTICE &nbsp; 02 / REVISE</aside><h1>Keep your DSA<br>skills <em>sharp.</em></h1><p>Track your solves, rate your recall, and see exactly what to revisit each day.</p><article style="margin-top:36px"><div class="row"><b style="font-size:16px">Practice activity</b><small>Sample · 30 weeks</small></div>${heat()}</article></div>
<form class="panel"><h2>${create ? "Create account" : "Welcome back"}</h2><p>${create ? "Save your practice history across devices." : "Sign in to your command center."}</p>
<label>Email<input type=email name=email autocomplete=email required placeholder="you@example.com"></label>
<label>Password<input type=password name=password minlength=8 autocomplete="${create ? "new" : "current"}-password" required placeholder="At least 8 characters"></label>
<button class=cta>${create ? "Create account" : "Sign in"} &nbsp; →</button>
<p style="text-align:center">${create ? "Already registered?" : "New here?"}</p><button type=button id=switch class=link>${create ? "Sign in" : "Create account"}</button></form></section>`;
  click("switch", () => login(!create));
  click("demo", () => {
    demo = true;
    rows = [
      "Two Sum",
      "Longest Palindromic Substring",
      "Merge k Sorted Lists",
      "Climbing Stairs",
      "Course Schedule",
      "Word Break",
    ].map((title, i) => ({
      lc_number: [1, 5, 23, 70, 207, 139][i],
      title,
      difficulty: ["Easy", "Medium", "Hard"][i % 3],
      category: "ABC"[i % 3],
      first_attempt: shift(day(), -10 + i),
      due_date: shift(day(), i - 1),
      solved_independently: i % 3 === 0,
      revisions: [],
      legacy: {},
    }));
    draw();
  });
  $("form").onsubmit = safe(async (e) => {
    let args = Object.fromEntries(new FormData(e.target));
    const data = check(
      await (create
        ? db.auth.signUp({
            ...args,
            options: { emailRedirectTo: location.origin },
          })
        : db.auth.signInWithPassword(args)),
    );
    if (!data.session) {
      login();
      $("form p").textContent =
        "Check your inbox and confirm your email. If the link opens localhost, come back here and sign in.";
    } else await start(data.user);
  });
}
async function start(u) {
  user = u;
  demo = false;
  rows = [];
  modal.close();
  const imported = check(await db.rpc("claim_tracker"));
  await sync();
  if (imported) note(imported + " problems imported from your tracker");
}
db.auth.onAuthStateChange((event, session) => {
  if (user && (!session || session.user.id !== user.id)) {
    user = null;
    rows = [];
    modal.close();
    login();
  }
});
async function sync() {
  if (!demo) {
    let id = user.id,
      all = [];
    for (let i = 0; ; i += 500) {
      let part = check(
        await db
          .from("problems")
          .select("*")
          .order("lc_number")
          .range(i, i + 499),
      );
      all.push(...part);
      if (part.length < 500) break;
    }
    if (id !== user?.id) return;
    rows = all;
  }
  draw();
}
const tabs = ["All", "Due", "Unrevised", "A", "B", "C"];
const unrevised = (r) => r.revisions.length === 0;
const newest = (a, b) =>
  (b.first_attempt || "").localeCompare(a.first_attempt || "") ||
  (b.created_at || "").localeCompare(a.created_at || "") ||
  b.lc_number - a.lc_number;
const oldest = (a, b) =>
  (a.first_attempt || "z").localeCompare(b.first_attempt || "z") ||
  a.lc_number - b.lc_number;
function draw() {
  nav.innerHTML =
    "<small>" +
    (demo ? "Demo · temporary" : esc(user.email)) +
    "</small>" +
    btn("exit", demo ? "Exit demo" : "Sign out", "link");
  click("exit", async () => {
    if (!demo) check(await db.auth.signOut({ scope: "local" }));
    user = null;
    demo = false;
    rows = [];
    filter = "All";
    query = "";
    login();
  });
  const route = location.hash.match(/^#problem\/(\d+)$/);
  if (route) {
    const r = rows.find((x) => x.lc_number === Number(route[1]));
    if (r) return problemPage(r);
    history.replaceState(null, "", "#library");
  }
  main.innerHTML = `<aside>${day()} / ${demo ? "SAMPLE DATA" : "CLOUD SYNC"}</aside><div class=row><h2>Practice dashboard</h2>${btn("add", "＋ Add problem", "cta")}</div>
<section class=grid>${[
    ["Problems", rows.length],
    ["Due now", rows.filter(due).length],
    ["Revisions", rows.flatMap((r) => r.revisions).length],
  ]
    .map(
      ([k, v]) => "<article><small>" + k + "</small><b>" + v + "</b></article>",
    )
    .join("")}</section>
<form class=row><input id=command placeholder="Revised #1 as A" required><button>Run ↵</button></form>
<p><small>Try “Add #1 Two Sum easy”, “Revised #1 as C” or “Show due”. Commands open a preview.</small></p>
<details><summary>Activity · last 30 weeks</summary>${heat(rows)}</details>
<div class=row style="margin-top:24px"><h3>Problem library</h3><nav>${tabs.map((v) => btn(v, v === "Unrevised" ? "Unrevised (" + rows.filter(unrevised).length + ")" : v, filter === v ? "cta" : "")).join("")}</nav></div>
<input id=search placeholder="Search by title or number" value="${esc(query)}"><section id=list></section>
<nav class=tools>${btn("refresh", "Sync") + (!demo ? btn("password", "Change password") : "") + btn("notify", "Daily reminders") + btn("excel", "Export Excel") + btn("backup", "Backup JSON") + btn("restore", "Import / restore")}</nav><input hidden type=file accept=".json,.xlsx"><p><small>— Ungraded · A · Independent (${intervals.A} days) &nbsp; B · With hints (${intervals.B} days) &nbsp; C · Relearn (${intervals.C} days). Each interval starts on the review date.</small></p>`;
  for (let f of tabs)
    click(f, () => {
      filter = f;
      draw();
    });
  $("#search").oninput = (e) => {
    query = e.target.value;
    list();
  };
  list();
  click("add", () => edit({}));
  click("refresh", sync);
  if (!demo)
    click("password", () =>
      popup(
        "Change password",
        field(
          "password",
          "New password (8 characters minimum)",
          "",
          "password",
        ),
        async ({ password }) => {
          if (password.length < 8) throw Error("Use at least 8 characters.");
          check(await db.auth.updateUser({ password }));
          note("Password updated");
        },
      ),
    );
  click("notify", notifications);
  click("excel", excel);
  click("backup", backup);
  click("restore", () => $("[type=file]").click());
  $("[type=file]").onchange = safe(async (e) => {
    let file = e.target.files[0];
    e.target.value = "";
    if (file) await restore(file);
  });
  $("form").onsubmit = safe(() => {
    let cmd = $("#command").value.trim(),
      m = cmd.match(
        /^(?:add|solved|log)\s+(?:lc\s*)?#?(\d+)\s+(.+?)\s+(easy|medium|hard)$/i,
      );
    if (m)
      return edit({
        lc_number: +m[1],
        title: m[2],
        difficulty: m[3][0].toUpperCase() + m[3].slice(1).toLowerCase(),
      });
    m = cmd.match(
      /^(?:reviewed?|revised?|solved)\s+(?:lc\s*)?#?(\d+)\s+(?:as\s+)?([abc])$/i,
    );
    if (m) {
      let r = rows.find((r) => r.lc_number === +m[1]);
      if (r) return review(r, m[2].toUpperCase());
      throw Error("Problem not found");
    }
    if (/^show (due|all|unrevised|[abc])$/i.test(cmd)) {
      filter = cmd[5].toUpperCase() + cmd.slice(6).toLowerCase();
      query = "";
      return draw();
    }
    throw Error("Try one of the command formats shown below the input.");
  });
}
function latestReview(r) {
  return r.revisions.reduce(
    (latest, x) =>
      typeof x.date === "string" && x.date > latest ? x.date : latest,
    "",
  );
}
function list() {
  const byReview = ["A", "B", "C"].includes(filter);
  const dates = new Map(rows.map((r) => [r, latestReview(r)]));
  const leastRecentlyReviewed = (a, b) =>
    (dates.get(a) || "z").localeCompare(dates.get(b) || "z") || oldest(a, b);

  let a = rows
    .filter(
      (r) =>
        (filter === "All" ||
          (filter === "Due"
            ? due(r)
            : filter === "Unrevised"
              ? unrevised(r)
              : r.category === filter)) &&
        ("#" + r.lc_number + " " + r.title)
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort(
      filter === "Due"
        ? (a, b) => a.due_date.localeCompare(b.due_date) || oldest(a, b)
        : byReview
          ? leastRecentlyReviewed
          : filter === "All"
            ? newest
            : oldest,
    );
  if (filter === "Unrevised" && !a.length && !query) {
    $("#list").innerHTML = "<p>Every problem has been reviewed.</p>";
    return;
  }
  $("#list").innerHTML =
    a
      .map(
        (r, i) =>
          `<div class="row item"><span class="badge ${esc(r.category)}">${esc(r.category || "—")}</span><div><a href="#problem/${r.lc_number}"><b>${r.legacy["LeetCode #"] === "N/A" ? "Tracker " + esc(r.legacy.Index) : "#" + r.lc_number} &nbsp;${esc(r.title)}</b></a><br><small>${byReview ? "Last reviewed · " + (dates.get(r) ? displayDate(dates.get(r)) : unrevised(r) ? "Never" : "Unknown") + "<br>" : ""}First attempt · ${r.first_attempt ? displayDate(r.first_attempt) : "Unknown"}<br>${esc(r.difficulty)} · ${r.revisions.length} reviews · ${r.revisions.filter((x) => x.failed ?? x.category === "C").length} failed · ${due(r) ? "<em>Due" : "Due"} ${esc(r.due_date || "—")}${due(r) ? "</em>" : ""}</small></div>${btn("e" + i, "Edit", "link") + btn("r" + i, "Review")}</div>`,
      )
      .join("") ||
    "<p>No matching problems. Add one or import your tracker.</p>";
  for (const link of document.querySelectorAll(".item a"))
    link.onclick = () =>
      history.replaceState({ libraryY: window.scrollY }, "", location.href);
  a.forEach((r, i) => {
    click("e" + i, () => edit(r));
    click("r" + i, () => review(r));
  });
}
function popup(title, html, save, label = "Save") {
  modal.innerHTML =
    "<div class=row><h3>" +
    title +
    "</h3>" +
    btn("close", "✕", "link") +
    "</div><form>" +
    html +
    "<output></output><button class=cta>" +
    label +
    "</button></form>";
  click("close", () => modal.close());
  $("dialog form").onsubmit = safe(async (e) => {
    await save(Object.fromEntries(new FormData(e.target)));
    modal.close();
  });
  modal.showModal();
}
const field = (k, l, v = "", type = "text") =>
  "<label>" +
  l +
  '<input required name="' +
  k +
  '" type="' +
  type +
  '" value="' +
  esc(v) +
  '"></label>';
const select = (k, l, v, arr) =>
  "<label>" +
  l +
  '<select name="' +
  k +
  '">' +
  arr
    .map(
      (x) => "<option " + (x === v ? "selected" : "") + ">" + x + "</option>",
    )
    .join("") +
  "</select></label>";
const grade = (g) =>
  select("category", "Recall · A independent / B hint / C relearn", g, [
    ...(g === null ? ["Ungraded"] : []),
    "A",
    "B",
    "C",
  ]);
async function save(r, old) {
  if (r.first_attempt > day())
    throw Error("First attempt must be today or earlier.");
  if (
    !r.title.trim() ||
    !Number.isInteger(r.lc_number) ||
    r.lc_number < 1 ||
    rows.some((x) => x !== old && x.lc_number === r.lc_number)
  )
    throw Error("Use a unique positive number and a title.");
  if (demo) {
    if (old) Object.assign(old, r);
    else rows.push(r);
  } else if (old) {
    let result = check(
      await db
        .from("problems")
        .update(r)
        .eq("id", old.id)
        .eq("revisions", JSON.stringify(old.revisions))
        .select(),
    );
    if (!result.length) throw Error("Data changed. Sync and retry.");
  } else check(await db.from("problems").insert(r));
  await sync();
}
function edit(r) {
  let old = rows.includes(r) ? r : null;
  popup(
    old ? "Edit problem" : "Add problem",
    field("lc_number", "LeetCode number", r.lc_number, "number") +
      field("title", "Title", r.title) +
      select("difficulty", "Difficulty", r.difficulty, [
        "Easy",
        "Medium",
        "Hard",
      ]) +
      field(
        "first_attempt",
        "First attempt",
        r.first_attempt || day(),
        "date",
      ) +
      (old && r.revisions.length ? grade(r.category) : "") +
      select(
        "result",
        "First solve",
        r.solved_independently === false ? "Assisted" : "Independent",
        ["Independent", "Assisted"],
      ) +
      (old
        ? field("due_date", "Next review", r.due_date || "", "date").replace(
            "required",
            "",
          )
        : "") +
      "<label>Notes<textarea name=notes>" +
      esc(r.legacy?.notes) +
      "</textarea></label>" +
      (old ? "<button type=button id=delete>Delete problem</button>" : ""),
    async (f) => {
      let { result, notes, ...data } = f;
      await save(
        {
          ...data,
          lc_number: +data.lc_number,
          solved_independently: result === "Independent",
          category:
            data.category === "Ungraded"
              ? null
              : (data.category ?? old?.category ?? null),
          due_date: old ? data.due_date || null : null,
          legacy: {
            ...r.legacy,
            notes,
          },
          revisions: r.revisions || [],
        },
        old,
      );
    },
  );
  if (old)
    click("delete", async () => {
      if (confirm("Delete this problem and its history?")) {
        if (demo) rows = rows.filter((x) => x !== r);
        else check(await db.from("problems").delete().eq("id", r.id));
        modal.close();
        await sync();
      }
    });
}
function review(r, g) {
  popup(
    "Review #" + r.lc_number,
    "<p>" +
      esc(r.title) +
      "</p>" +
      grade(g || r.category) +
      field("date", "Reviewed on", day(), "date") +
      "<label>Notes<textarea name=notes></textarea></label><p id=preview></p>",
    async (f) => {
      if (f.category === "Ungraded")
        throw Error("Choose a grade for this new review.");
      if (
        f.date > day() ||
        f.date < (r.revisions.at(-1)?.date || r.first_attempt)
      )
        throw Error("Check the review date.");
      await save(
        {
          ...r,
          category: f.category,
          revisions: [...r.revisions, f],
          due_date: calculate(),
        },
        r,
      );
    },
    "Log review",
  );
  function calculate() {
    let f = new FormData($("dialog form")),
      grade = f.get("category");
    return grade === "Ungraded" ? "Choose a grade" : next(f.get("date"), grade);
  }
  $("dialog form").onchange = () =>
    ($("#preview").textContent = "Next review · " + calculate());
  $("dialog form").onchange();
}

function download(data, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = "DSA-" + day() + name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const clean = ({
  lc_number,
  title,
  difficulty,
  category,
  first_attempt,
  solved_independently,
  due_date,
  legacy,
  revisions,
}) => ({
  lc_number,
  title,
  difficulty,
  category,
  first_attempt,
  solved_independently,
  due_date,
  legacy,
  revisions,
});
function backup() {
  download(JSON.stringify(rows.map(clean), null, 2), ".json");
}
async function excel() {
  let book = new Excel.Workbook(),
    s = book.addWorksheet("Problems"),
    h = book.addWorksheet("Reviews");
  s.addRow(Object.keys(clean({})));
  h.addRow(["Number", "Date", "Category", "Notes", "Failed", "Outcome"]);
  const orig = book.addWorksheet("Original tracker");
  const headers = [
    "Index",
    "Problem",
    "Failed Revision 1",
    "Failed Revision 2",
    "LeetCode #",
    "Difficulty",
    "First Attempt Date",
    "Revision 1",
    "Revision 2",
    "Revision 3",
    "Did by my own in first attempt",
  ];
  orig.addRow(headers);
  for (let r of rows
    .filter((x) => x.legacy.Index)
    .sort((a, b) => a.legacy.Index - b.legacy.Index))
    orig.addRow(headers.map((k) => r.legacy[k]));
  const queue = book.addWorksheet("Unrevised");
  queue.addRow(["LeetCode #", "Problem", "Difficulty", "First attempt"]);
  [...rows].sort(oldest).forEach((r) => {
    if (unrevised(r))
      queue.addRow([
        r.legacy["LeetCode #"] === "N/A" ? "N/A" : r.lc_number,
        r.title,
        r.difficulty,
        r.first_attempt,
      ]);
    s.addRow(
      Object.values(clean(r)).map((v) =>
        v && typeof v === "object" ? JSON.stringify(v) : v,
      ),
    );
    attempts(r).forEach((x) =>
      h.addRow([r.lc_number, x.date, x.category, x.note, x.failed, x.label]),
    );
  });
  for (let t of [s, h, orig, queue]) {
    t.views = [{ state: "frozen", ySplit: 1 }];
    t.columns.forEach((c) => (c.width = 24));
    t.getColumn(2).width = 38;
    t.getRow(1).font = { bold: true, color: { argb: "FF188047" } };
  }
  download(await book.xlsx.writeBuffer(), ".xlsx");
}
async function restore(file) {
  let data;
  if (/json$/i.test(file.name)) data = JSON.parse(await file.text()).map(clean);
  else {
    let b = new Excel.Workbook();
    await b.xlsx.load(await file.arrayBuffer());
    const master = parseMaster(b);
    data = master || [];
    if (!master)
      for (let sheet of b.worksheets) {
        if (sheet.name === "Unrevised" && b.getWorksheet("Problems")) continue;
        let keys;
        sheet.eachRow((row) => {
          let cells = Array.from({ length: row.cellCount }, (_, i) => {
            let c = row.getCell(i + 1),
              v = c.value?.result ?? c.value;
            return v instanceof Date
              ? v.toISOString().slice(0, 10)
              : typeof v === "object"
                ? c.text
                : v;
          });
          if (!keys) {
            if (cells.some((x) => /title|problem name|question name/i.test(x)))
              keys = cells;
            return;
          }
          let raw = Object.fromEntries(
            cells.map((v, i) => [keys[i] || "col" + i, v]),
          );
          if ("lc_number" in raw && "legacy" in raw && "revisions" in raw) {
            data.push(
              clean({
                ...raw,
                category: raw.category || null,
                due_date: raw.due_date || null,
                legacy: JSON.parse(raw.legacy),
                revisions: JSON.parse(raw.revisions),
              }),
            );
            return;
          }
          let get = (re) => raw[Object.keys(raw).find((k) => re.test(k))];
          let num =
              raw.lc_number ??
              get(/^(lc|leetcode|problem)\s*(no\.?|number|#|id)?$/i),
            title = get(/title|problem name|question name/i);
          if (!num && !title) return;
          let category = String(get(/category|grade/i) || "")
              .trim()
              .toUpperCase(),
            first = raw.first_attempt ?? get(/first attempt|attempt date/i),
            revisions = [];
          for (let [k, v] of Object.entries(raw))
            if (/rev/i.test(k) && /^\d{4}-\d\d-\d\d$/.test(v))
              revisions.push({ date: v, category });
          let last = revisions.at(-1)?.date || first,
            solved = get(/independent/i);
          data.push({
            lc_number: Number(num),
            title,
            difficulty: get(/difficulty/i),
            category,
            first_attempt: first || null,
            solved_independently:
              solved == null ? null : /^(yes|true|1)$/i.test(solved),
            due_date:
              raw.due_date ||
              get(/due date|next revision/i) ||
              (last && /^[ABC]$/.test(category) ? next(last, category) : null),
            legacy: raw,
            revisions,
          });
        });
      }
  }
  if (!data.length)
    throw Error("No tracker rows found. Use the exported Excel headers.");
  let seen = new Set();
  for (let r of data) {
    if (
      !Number.isInteger(r.lc_number) ||
      r.lc_number < 1 ||
      seen.has(r.lc_number) ||
      typeof r.title !== "string" ||
      !r.title.trim() ||
      ![null, "A", "B", "C"].includes(r.category) ||
      !["Easy", "Medium", "Hard"].includes(r.difficulty) ||
      !Array.isArray(r.revisions) ||
      !r.legacy ||
      r.revisions.some((x) => !x || typeof x !== "object") ||
      [r.first_attempt, r.due_date].some(
        (d) => d && !/^\d{4}-\d\d-\d\d$/.test(d),
      )
    )
      throw Error(
        "Check tracker row " +
          (seen.size + 2) +
          " and column headers. Nothing imported.",
      );
    seen.add(r.lc_number);
  }
  popup(
    "Import " + data.length + " problems",
    "<p>Replace " +
      rows.filter((r) => seen.has(r.lc_number)).length +
      " matching numbers, keeping other entries. A backup will download first.</p><pre>" +
      esc(JSON.stringify(data[0], null, 2)) +
      "</pre>",
    async () => {
      if (rows.length) backup();
      if (demo) rows = rows.filter((r) => !seen.has(r.lc_number)).concat(data);
      else
        check(
          await db.from("problems").upsert(
            data.map((r) => ({ ...r, user_id: user.id })),
            { onConflict: "user_id,lc_number" },
          ),
        );
      await sync();
      note("Imported " + data.length + " problems");
    },
    "Confirm import",
  );
}
async function notifications() {
  if (demo) return note("Sign in to enable reminders.");
  if (!("PushManager" in window))
    throw Error("Push unavailable. On iPhone install to Home Screen first.");
  await navigator.serviceWorker.register("/sw.js");
  let manager = (await navigator.serviceWorker.ready).pushManager,
    sub = await manager.getSubscription();
  let active =
    sub &&
    check(
      await db.from("dsa_push").select("endpoint").eq("endpoint", sub.endpoint),
    ).length;
  popup(
    "Daily reminders",
    "<p>Get a push notification on this device when reviews are due, around 03:00 UTC daily. Reminders continue after sign-out until disabled.</p>",
    async () => {
      if (active) {
        check(await db.from("dsa_push").delete().eq("endpoint", sub.endpoint));
        await sub.unsubscribe();
      } else {
        if ((await Notification.requestPermission()) !== "granted")
          throw Error("Allow notifications in browser settings.");
        if (sub) await sub.unsubscribe();
        let s = await manager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: config.push,
        });
        check(
          await db.from("dsa_push").insert({
            endpoint: s.endpoint,
            keys: s.toJSON().keys,
            zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }),
        );
      }
      note(active ? "Reminders off" : "Reminders enabled");
    },
    active ? "Disable" : "Enable",
  );
}
safe(async () => {
  let session = check(await db.auth.getSession()).session;
  if (session) await start(session.user);
  else login();
})();
window.addEventListener("focus", () => {
  if (user && !modal.open && !$("#command")?.value) safe(sync)();
});

function attempts(r) {
  let failures = 0,
    successes = 0;
  return [...r.revisions]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map((x) => {
      const failed = x.failed ?? x.category === "C";
      const label = failed
        ? "Failed revision " + ++failures
        : "Successful revision " + ++successes;
      const note =
        typeof x.failed === "boolean" &&
        /^(Failed )?Revision \d+$/i.test(x.notes)
          ? ""
          : x.notes;
      return { ...x, failed, label, note };
    });
}
function displayDate(date) {
  if (!date) return "Unscheduled";
  const d = new Date(date + "T12:00");
  return isNaN(d)
    ? "Unknown date"
    : d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}
function problemPage(r) {
  const events = attempts(r),
    failed = events.filter((x) => x.failed).length;
  const code =
    r.legacy["LeetCode #"] === "N/A"
      ? "Tracker " + esc(r.legacy.Index)
      : "LeetCode #" + r.lc_number;
  main.innerHTML = `<section class="problem"><a class="back" href="#library">← Problem library</a>
 <div class="row"><aside>${code} · ${esc(r.difficulty)}</aside><span class="badge ${esc(r.category)}">${r.category ? "Grade " + esc(r.category) : "Ungraded"}</span></div>
 <h2 tabindex="-1">${esc(r.title)}</h2>
 <div class="row"><p>Next review · ${displayDate(r.due_date)}</p><nav>${btn("modify", "Edit") + btn("log", "Log review", "cta")}</nav></div>
 <div class="grid">${[
   ["Reviews", events.length],
   ["Successful", events.length - failed],
   ["Failed", failed],
 ]
   .map(
     ([label, n]) =>
       "<article><small>" + label + "</small><b>" + n + "</b></article>",
   )
   .join("")}</div>
 ${r.legacy.notes ? "<article><h3>Notes</h3><p>" + esc(r.legacy.notes) + "</p></article>" : ""}
 <article class="timeline"><h3>Practice history</h3>
 <ol>${[{ label: "First attempt", date: r.first_attempt, note: r.solved_independently == null ? "" : r.solved_independently ? "Solved independently" : "Solved with help" }, ...events].map((x, i) => `<li class="${i ? (x.failed ? "miss" : "pass") : "start"}"><div class="row"><b>${x.label}</b><time>${displayDate(x.date)}</time></div>${x.category ? "<small>Grade " + esc(x.category) + "</small>" : ""}${x.note ? "<p>" + esc(x.note) + "</p>" : ""}</li>`).join("")}</ol>
 ${events.length ? "" : "<p>Log your first review to choose a grade.</p>"}</article></section>`;
  click("modify", () => edit(r));
  click("log", () => review(r));
}
window.addEventListener("hashchange", () => {
  if (!demo && !user) return;
  if (modal.open) modal.close();
  draw();
  if (location.hash.startsWith("#problem/")) {
    window.scrollTo(0, 0);
    $(".problem h2")?.focus();
  } else if (history.state?.libraryY != null)
    window.scrollTo(0, history.state.libraryY);
});
