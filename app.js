import { week, mastery, reasons, gradeHistory } from "./insights.cjs";
import { groupTopics, summarize } from "./topics.cjs";
import { plan, streak, intervals, reviewDays } from "./practice.cjs";
import slugs from "./slugs.json";
import parseMaster from "./tracker.cjs";
import { createClient } from "@supabase/supabase-js";
import Excel from "exceljs";
import config from "./config.json";
const demoOnly = new URLSearchParams(location.search).get("demo") === "1";
const db = demoOnly ? null : createClient(config.url, config.key),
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
const next = (date, grade, prior) => shift(date, reviewDays(grade, prior));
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
        displayDate(date) +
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
  resetClock();
  blindId = null;
  weekOffset = 0;
  allMistakes = false;
  $("#sideMenu")?.remove();
  topicSearch = selectedTopic = selectedDay = "";
  fromTopics = calendarOpen = false;
  calendarOffset = 0;
  changes.length = 0;
  statsOpen = false;
  planOpen = false;
  nav.innerHTML = btn("demo", "Try demo ↗", "link");
  main.innerHTML = `<section class="login"><div><aside>01 / PRACTICE &nbsp; 02 / REVISE</aside><h1>Keep your DSA<br>skills <em>sharp.</em></h1><p>Track your solves, rate your recall, and see exactly what to revisit each day.</p><article style="margin-top:36px"><div class="row"><b style="font-size:16px">Practice activity</b><small>Sample · 30 weeks</small></div>${heat()}</article></div>
<form class="panel"><h2>${create ? "Create account" : "Welcome back"}</h2><p>${create ? "Save your practice history across devices." : "Sign in to your command center."}</p>
<label>Email<input type=email name=email autocomplete=email required placeholder="you@example.com"></label>
<label>Password<input type=password name=password minlength=8 autocomplete="${create ? "new" : "current"}-password" required placeholder="At least 8 characters"></label>
<button class=cta>${create ? "Create account" : "Sign in"} &nbsp; →</button>
<p style="text-align:center">${create ? "Already registered?" : "New here?"}</p><button type=button id=switch class=link>${create ? "Sign in" : "Create account"}</button></form></section>`;
  click("switch", () => login(!create));
  click("demo", startDemo);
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
function startDemo() {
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
}
async function start(u) {
  user = u;
  demo = false;
  rows = [];
  modal.close();
  await sync();
}
db?.auth.onAuthStateChange((event, session) => {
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
const tabs = [
  "All",
  "Due",
  "Unrevised",
  "A",
  "B",
  "C",
  "FirstSolo",
  "FirstHelp",
];
const firstAttemptTabs = {
  FirstSolo: { label: "First try · Solo", independent: true },
  FirstHelp: { label: "First try · With help", independent: false },
};
function tabLabel(tab) {
  const first = firstAttemptTabs[tab];
  if (first)
    return (
      first.label +
      " (" +
      rows.filter((r) => r.solved_independently === first.independent).length +
      ")"
    );
  return tab === "Unrevised"
    ? "Unrevised (" + rows.filter(unrevised).length + ")"
    : tab;
}
const difficultyRank = { Hard: 0, Medium: 1, Easy: 2 };
const hardestFirst = (a, b) =>
  (difficultyRank[a.difficulty] ?? 3) - (difficultyRank[b.difficulty] ?? 3) ||
  oldest(a, b);
const unrevised = (r) => r.revisions.length === 0;
const newest = (a, b) =>
  (b.first_attempt || "").localeCompare(a.first_attempt || "") ||
  (b.created_at || "").localeCompare(a.created_at || "") ||
  b.lc_number - a.lc_number;
const oldest = (a, b) =>
  (a.first_attempt || "z").localeCompare(b.first_attempt || "z") ||
  a.lc_number - b.lc_number;
let renderedDate = day();
setInterval(() => {
  if (
    (demo || user) &&
    day() !== renderedDate &&
    !modal.open &&
    !$("#command")?.value
  )
    draw();
}, 60000);
function draw() {
  renderedDate = day();
  nav.innerHTML =
    "<small>" +
    (demo ? "Demo · temporary" : esc(user.email)) +
    "</small>" +
    (changes.length
      ? btn("undo", "↶ Undo " + changes.at(-1).action.toLowerCase())
      : "") +
    btn("exit", demo ? "Exit demo" : "Sign out", "link");
  if (changes.length) click("undo", undo);
  click("exit", async () => {
    if (demoOnly) return location.replace("/");
    if (!demo) check(await db.auth.signOut({ scope: "local" }));
    user = null;
    demo = false;
    rows = [];
    filter = "All";
    query = "";
    login();
  });
  const reminders = location.hash === "#reminders";
  if (reminders) history.replaceState(null, "", "#settings");
  sideMenu();
  if (location.hash !== "#blind") {
    clearInterval(clockTimer);
    if (running !== null) pauseClock();
  }
  if (location.hash === "#settings") {
    fromTopics = false;
    settingsPage();
    if (reminders) safe(notifications)();
    return;
  }
  if (location.hash === "#weekly") {
    fromTopics = false;
    return weekPage();
  }
  if (location.hash === "#blind") {
    fromTopics = false;
    return blindPage();
  }
  if (location.hash === "#topics") {
    fromTopics = false;
    return topicPage();
  }
  const route = location.hash.match(/^#problem\/(\d+)$/);
  if (route) {
    const r = rows.find((x) => x.lc_number === Number(route[1]));
    if (r) return problemPage(r);
    history.replaceState(null, "", "#library");
  }
  fromTopics = false;
  main.innerHTML = `<aside>${displayDate(day())} / ${demo ? "SAMPLE DATA" : "CLOUD SYNC"}</aside><div class=row><h2>Practice dashboard</h2>${btn("add", "＋ Add problem", "cta")}</div>
<section class=grid>${[
    ["Problems", rows.length],
    ["Due now", rows.filter(due).length],
    ["Reviews", rows.flatMap((r) => r.revisions).length],
  ]
    .map(
      ([k, v]) => "<article><small>" + k + "</small><b>" + v + "</b></article>",
    )
    .join("")}</section>
${summary()}<form class=row><input id=command placeholder="Revised #1 as A" required><button>Run ↵</button></form>
<p><small>Try “Add #1 Two Sum easy”, “Revised #1 as C” or “Show due”. Commands open a preview.</small></p>

<div class=row style="margin-top:24px"><h3>Problem library</h3><nav>${tabs.map((v) => btn(v, tabLabel(v), filter === v ? "cta" : "")).join("")}</nav></div>
<input id=search placeholder="Search by title or number" value="${esc(query)}"><section id=list></section>
<p><small>— Ungraded · A (${intervals.A} days, +15 per consecutive A) &nbsp; B (${intervals.B} days) &nbsp; C (${intervals.C} days). Each interval starts on the review date.</small></p>`;
  bindSummary();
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
  const first = firstAttemptTabs[filter];
  const byReview = ["A", "B", "C"].includes(filter);
  const dates = new Map(rows.map((r) => [r, latestReview(r)]));
  const leastRecentlyReviewed = (a, b) =>
    (dates.get(a) || "z").localeCompare(dates.get(b) || "z") || oldest(a, b);

  let a = rows
    .filter(
      (r) =>
        (filter === "All" ||
          (filter === "Due"
            ? Boolean(r.due_date)
            : filter === "Unrevised"
              ? unrevised(r)
              : first
                ? r.solved_independently === first.independent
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
          : first
            ? hardestFirst
            : filter === "All"
              ? newest
              : oldest,
    );
  if (filter === "Unrevised" && !a.length && !query) {
    $("#list").innerHTML = "<p>Every problem has been reviewed.</p>";
    return;
  }
  const items = a.map(
    (r, i) =>
      `<div class="row item"><span class="badge ${esc(r.category)}">${esc(r.category || "—")}</span><div><a href="#problem/${r.lc_number}"><b>${r.legacy["LeetCode #"] === "N/A" ? (r.legacy.Index ? "Tracker " + esc(r.legacy.Index) : "GFG") : "#" + r.lc_number} &nbsp;${esc(displayTitle(r))}</b></a> ${leetcode(r)}<br><small>${byReview ? "Last reviewed · " + (dates.get(r) ? displayDate(dates.get(r)) : unrevised(r) ? "Never" : "Unknown") + "<br>" : ""}First attempt · ${r.first_attempt ? displayDate(r.first_attempt) : "Unknown"}<br>${esc(r.difficulty)} · ${r.revisions.length} reviews · ${r.revisions.filter((x) => x.failed ?? x.category === "C").length} failed · ${due(r) ? "<em>Due" : "Due"} ${r.due_date ? displayDate(r.due_date) : "—"}${due(r) ? "</em>" : ""}</small></div>${btn("e" + i, "Edit", "link") + btn("r" + i, "Review")}</div>`,
  );
  if (filter === "Due") {
    const n = a.filter(due).length;
    $("#list").innerHTML =
      `<section id="dueNow"><h3>Due now · ${n}</h3>${items.slice(0, n).join("") || "<p>Nothing due right now.</p>"}</section><section id="upcoming"><h3>Upcoming · ${items.length - n}</h3>${items.slice(n).join("") || "<p>No upcoming reviews.</p>"}</section>`;
  } else
    $("#list").innerHTML =
      items.join("") ||
      "<p>No matching problems. Add one or import your tracker.</p>";
  for (const link of document.querySelectorAll('.item a[href^="#"]'))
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
    const values = Object.fromEntries(new FormData(e.target));
    for (const input of e.target.querySelectorAll("[data-date]"))
      values[input.name] = parseDate(input.value) || "";
    await save(values);
    modal.close();
  });
  setupDates($("dialog form"));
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
const meanings = {
  A: "Fully correct, independently",
  B: "Knew the approach, implementation issues",
  C: "Partial approach or little to no implementation",
};
const grade = (g, label = "Grade") =>
  `<label>${label}<select name="category">${g == null ? '<option value="Ungraded">Choose a grade</option>' : ""}${Object.entries(
    meanings,
  )
    .map(
      ([k, v]) =>
        `<option value="${k}" ${g === k ? "selected" : ""}>${k} · ${v}</option>`,
    )
    .join("")}</select></label>`;
async function save(r, old) {
  if (r.first_attempt > day())
    throw Error("First attempt must be today or earlier.");
  if (!r.title.trim()) throw Error("Enter a problem title.");
  if (!Number.isInteger(r.lc_number) || r.lc_number < 1)
    throw Error("Enter a positive whole number for the problem.");
  // A refresh can replace every JS object while a form is open. Only
  // additions and renumbering need a uniqueness check. Keep the original
  // snapshot for the server's optimistic concurrency check.
  if (
    old?.lc_number !== r.lc_number &&
    rows.some((x) => x.lc_number === r.lc_number)
  )
    throw Error("This problem number is already in your library.");
  await change(
    old || null,
    old ? { ...old, ...r } : r,
    !old
      ? "Addition"
      : r.revisions.length > old.revisions.length
        ? "Review"
        : "Edit",
  );
}
function displayTitle(r) {
  return r.legacy?.Problem ? r.title.replace(/\s*\([ABC]\)\s*$/, "") : r.title;
}
function edit(r) {
  let old = rows.includes(r) ? r : null;
  const gfg = r.legacy?.["LeetCode #"] === "N/A";
  popup(
    old ? "Edit problem" : "Add problem",
    (old
      ? ""
      : select("platform", "Platform", "LeetCode", [
          "LeetCode",
          "GeeksforGeeks",
        ])) +
      (gfg
        ? ""
        : field("lc_number", "LeetCode number", r.lc_number, "number")) +
      (!old || gfg
        ? field(
            "gfgUrl",
            "GFG link (optional, otherwise matched by title or searched)",
            gfgUrl(r.legacy?.gfgUrl),
            "url",
          ).replace("required", "")
        : "") +
      field("title", "Title", old ? displayTitle(r) : r.title) +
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
      let { result, notes, platform, gfgUrl: link, ...data } = f;
      const useGfg = gfg || platform === "GeeksforGeeks";
      if (useGfg) {
        if (link && !gfgUrl(link))
          throw Error(
            "Paste an HTTPS GeeksforGeeks problem or DSA article link.",
          );
        let id = 2000000;
        while (rows.some((x) => x.lc_number === id)) id++;
        data.lc_number = old?.lc_number ?? id;
      }
      if (old && data.title === displayTitle(old)) data.title = old.title;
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
            ...(useGfg ? { "LeetCode #": "N/A", gfgUrl: gfgUrl(link) } : {}),
            notes,
          },
          revisions: r.revisions || [],
        },
        old,
      );
    },
  );
  if (!old) {
    const platform = $("dialog [name=platform]");
    platform.onchange = () => {
      const isGfg = platform.value === "GeeksforGeeks";
      for (const [name, hide] of [
        ["lc_number", isGfg],
        ["gfgUrl", !isGfg],
      ]) {
        const input = $("dialog [name=" + name + "]");
        input.disabled = hide;
        input.parentElement.style.display = hide ? "none" : "block";
      }
    };
    platform.onchange();
  }
  if (old)
    click("delete", async () => {
      if (confirm("Delete this problem and its history?")) {
        await change(r, null, "Deletion");
        modal.close();
      }
    });
}
function review(r, g, blind = null) {
  const prior = gradeHistory(r, attempts(r));
  const schedule = (date, grade) => next(date, grade, prior);
  popup(
    r.legacy["LeetCode #"] === "N/A"
      ? "Review · GFG"
      : "Review #" + r.lc_number,
    "<p>" +
      esc(displayTitle(r)) +
      "</p>" +
      (r.category
        ? `<small>Previous grade · ${esc(r.category)}${r.category === "C" ? " · Solved it? Choose A or B." : ""}</small>`
        : "") +
      grade(g ?? null, "This attempt") +
      '<small id="meaning"></small><label id="resultLabel">Final result<select name=outcome><option value="">Choose a result</option><option value="solved">Solved</option><option value="failed">Failed / incomplete</option></select></label>' +
      field("date", "Reviewed on", day(), "date") +
      (blind?.seconds
        ? "<p>Time · " + secondsText(blind.seconds) + "</p>"
        : "") +
      '<label id="mistakeField" hidden>What went wrong? (optional)<select name="mistake"><option value="">Skip</option>' +
      reasons.map((x) => "<option>" + x + "</option>").join("") +
      "</select></label>" +
      "<label>Notes<textarea name=notes></textarea></label><p id=preview></p>",
    async (f) => {
      if (f.category === "A") f.outcome = "independent";
      if (f.category === "C") f.outcome = "failed";
      if (f.category === "B" && !["solved", "failed"].includes(f.outcome))
        throw Error("Choose the result for B.");
      f.failed = f.outcome === "failed";
      if (
        r.category &&
        r.revisions.length &&
        !r.revisions.some((x) => x.category)
      )
        f.previousGrade = r.category;
      if (!f.mistake || f.category === "A") delete f.mistake;
      if (blind) {
        f.blind = true;
        if (blind.seconds) f.seconds = blind.seconds;
      }
      if (f.category === "Ungraded")
        throw Error("Choose a grade for this new review.");
      if (f.date > day() || f.date < (latestReview(r) || r.first_attempt))
        throw Error("Check the review date.");
      await save(
        {
          ...r,
          category: f.category,
          revisions: [...r.revisions, f],
          due_date: schedule(f.date, f.category),
        },
        r,
      );
      if (blind) {
        resetClock();
        blindId = null;
        location.hash = "#problem/" + r.lc_number;
      }
    },
    "Log review",
  );
  const outcome = $("dialog [name=outcome]"),
    rating = $("dialog [name=category]");
  rating.onchange = () => {
    const value = rating.value;
    const ask = value === "B";
    $("#mistakeField").hidden = !["B", "C"].includes(value);
    $("#meaning").textContent =
      value === "C"
        ? meanings.C + " · Failed attempt. If solved, choose A or B."
        : meanings[value] || "";
    $("#resultLabel").hidden = !ask;
    outcome.required = ask;
    outcome.value = value === "A" ? "solved" : value === "C" ? "failed" : "";
  };
  rating.onchange();
  const preview = () => {
    const iso = parseDate($("dialog [name=date]").value);
    $("#preview").textContent = !iso
      ? "Enter a valid date in DD-MM-YYYY format."
      : rating.value === "Ungraded"
        ? "Choose a grade to see the next date."
        : "Grade " +
          rating.value +
          " · Next review · " +
          displayDate(schedule(iso, rating.value));
  };
  $("dialog form").oninput = $("dialog form").onchange = preview;
  preview();
}

function download(data, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], { type: name.endsWith(".ics") ? "text/calendar" : "" }),
  );
  a.download = "DSA-" + displayDate(day()) + name;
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
function addTracker(book) {
  const sheet = book.addWorksheet("DSA Tracker");
  const records = [...rows].sort(oldest).map((r) => {
    const history = attempts(r);
    return {
      r,
      failed: history.filter((x) => x.failed),
      passed: history.filter((x) => !x.failed),
    };
  });
  const slots = (key, label) =>
    Array.from(
      { length: Math.max(4, ...records.map((item) => item[key].length)) },
      (_, i) => label + " " + (i + 1),
    );
  const failed = slots("failed", "Failed Revision");
  const passed = slots("passed", "Successful Revision");
  const headers = [
    "Index",
    "Problem",
    ...failed,
    "LeetCode #",
    "Difficulty",
    "First Attempt Date",
    ...passed,
    "Did by my own in first attempt",
  ];
  const date = (value) => (value ? new Date(value + "T00:00:00Z") : null);
  const dates = (slots, events) => slots.map((_, i) => date(events[i]?.date));
  sheet.addRow(headers);
  records.forEach(({ r, failed: misses, passed: hits }, i) => {
    const name = displayTitle(r) + (r.category ? " (" + r.category + ")" : "");
    sheet.addRow([
      i + 1,
      name,
      ...dates(failed, misses),
      r.legacy["LeetCode #"] === "N/A" ? "N/A" : r.lc_number,
      r.difficulty,
      date(r.first_attempt),
      ...dates(passed, hits),
      r.solved_independently == null
        ? null
        : r.solved_independently
          ? "Yes"
          : "No",
    ]);
  });
  sheet.views = [{ state: "frozen", xSplit: 2, ySplit: 1 }];
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: sheet.rowCount, column: headers.length },
  };
  sheet.getRow(1).height = 46;
  headers.forEach((label, i) => {
    const col = sheet.getColumn(i + 1);
    col.width = i === 0 ? 10 : i === 1 ? 49 : label.startsWith("Did") ? 23 : 18;
    const miss = label.startsWith("Failed"),
      hit = label.startsWith("Successful");
    if (miss || hit || label === "First Attempt Date")
      col.numFmt = "dd-mm-yyyy";
    const head = sheet.getCell(1, i + 1);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: miss ? "FF993D40" : hit ? "FF166550" : "FF1F4E78" },
    };
    head.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
    col.eachCell((cell, n) => {
      if (n === 1) return;
      cell.alignment = {
        vertical: "middle",
        horizontal: i === 1 ? "left" : "center",
        wrapText: i === 1,
      };
      if (n % 2 === 0)
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF0F5FA" },
        };
      if (miss || hit)
        cell.font = { color: { argb: miss ? "FF993D40" : "FF166550" } };
    });
  });
}
async function excel() {
  const book = new Excel.Workbook();
  addTracker(book);
  const s = book.addWorksheet("Problems", { state: "hidden" }),
    h = book.addWorksheet("Reviews");
  s.addRow(Object.keys(clean({})));
  h.addRow([
    "Number",
    "Date",
    "Category",
    "Notes",
    "Failed",
    "Outcome",
    "Review method",
    "Mistake",
    "Timed seconds",
    "Blind practice",
  ]);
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
      h.addRow([
        r.lc_number,
        x.date,
        x.category,
        x.note,
        x.failed,
        x.label,
        x.outcome,
        x.mistake,
        x.seconds,
        x.blind,
      ]),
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
async function restore(file, snapshotDate = null) {
  let data;
  if (/json$/i.test(file.name)) data = JSON.parse(await file.text()).map(clean);
  else {
    let b = new Excel.Workbook();
    await b.xlsx.load(await file.arrayBuffer());
    const master = b.getWorksheet("Problems") ? null : parseMaster(b);
    data = master || [];
    if (!master)
      for (let sheet of b.worksheets) {
        if (
          b.getWorksheet("Problems")?.getCell("A1").text === "lc_number" &&
          sheet.name !== "Problems"
        )
          continue;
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
    (snapshotDate ? "Restore " : "Import ") + data.length + " problems",
    (snapshotDate
      ? "<p>Snapshot from " + displayDate(snapshotDate) + "</p>"
      : "") +
      "<p>Replace " +
      rows.filter((r) => seen.has(r.lc_number)).length +
      " matching numbers, keeping other entries. A backup will download first.</p>" +
      (snapshotDate
        ? "<p>This will overwrite changes to those problems made since this snapshot. Close to cancel.</p>"
        : "<pre>" + esc(JSON.stringify(data[0], null, 2)) + "</pre>"),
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
      changes.length = 0;
      await sync();
      note("Imported " + data.length + " problems");
    },
    snapshotDate ? "Confirm restore" : "Confirm import",
  );
}
async function notifications() {
  if (demo) return note("Sign in to enable reminders.");
  const fallback =
    '<p><button type="button" id="calendarFile">Download calendar reminder</button><br><small>Import once into your calendar for a daily 08:30 IST alert, even with nothing due.</small></p>';
  function bindCalendar() {
    click("calendarFile", () => {
      const now = new Date();
      const stamp = (d) =>
        d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
      const start = new Date(now);
      start.setUTCHours(3, 0, 0, 0);
      if (start <= now) start.setUTCDate(start.getUTCDate() + 1);
      download(
        [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//DSA Command Center//Practice//EN",
          "BEGIN:VEVENT",
          "UID:daily-practice@" + location.hostname,
          "DTSTAMP:" + stamp(now),
          "DTSTART:" + stamp(start),
          "DURATION:PT15M",
          "RRULE:FREQ=DAILY",
          "SUMMARY:Check DSA revisions",
          "URL:" + location.origin + "/",
          "BEGIN:VALARM",
          "TRIGGER:PT0S",
          "ACTION:DISPLAY",
          "DESCRIPTION:Check DSA revisions",
          "END:VALARM",
          "END:VEVENT",
          "END:VCALENDAR",
          "",
        ].join("\r\n"),
        "-reminder.ics",
      );
    });
  }
  let registration, manager, sub;
  try {
    if (
      !("PushManager" in window) ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator)
    )
      throw Error("Push unavailable. On iPhone install to Home Screen first.");
    await navigator.serviceWorker.register("/sw.js");
    registration = await navigator.serviceWorker.ready;
    manager = registration.pushManager;
    sub = await manager.getSubscription();
  } catch {
    popup(
      "Daily reminders",
      "<p>Browser push unavailable. On iPhone, open from the Home Screen.</p>" +
        fallback,
      async () => {},
      "Close",
    );
    bindCalendar();
    return;
  }
  let active =
    sub &&
    check(
      await db.from("dsa_push").select("endpoint").eq("endpoint", sub.endpoint),
    ).length;
  popup(
    "Daily reminders",
    (active
      ? "<p>Enabled on this device.</p>"
      : "<p>Enable and allow notifications in this browser. You’ll receive a test notification.</p>") +
      "<p>Reminders run around 08:30 IST (03:00 UTC) when reviews are due. They continue after sign-out until disabled.</p>" +
      (active ? "" : fallback),
    async () => {
      if (active) {
        check(await db.from("dsa_push").delete().eq("endpoint", sub.endpoint));
        await sub.unsubscribe();
      } else {
        if ((await Notification.requestPermission()) !== "granted")
          throw Error("Allow notifications in browser settings.");
        if (sub) await sub.unsubscribe();
        let s;
        try {
          s = await manager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: config.push,
          });
        } catch (error) {
          $("dialog .cta").textContent = "Retry";
          throw Error(
            "Push registration failed. Check site notification permissions and try a regular Chrome or Edge window on another network. In Brave, enable Google services for push messaging and restart. " +
              error.message,
          );
        }
        check(
          await db.from("dsa_push").insert({
            endpoint: s.endpoint,
            keys: s.toJSON().keys,
            zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }),
        );
      }
      if (!active) {
        try {
          await registration.showNotification("DSA Command Center", {
            body: "Daily reminders enabled on this device.",
            tag: "dsa-confirm",
          });
        } catch {
          note(
            "Device registered. Check your notification settings if no alert appears.",
          );
          return;
        }
      }
      note(active ? "Reminders off" : "Reminders enabled");
    },
    active ? "Disable" : "Enable",
  );
  if (!active) bindCalendar();
}
const changes = [];
async function writeProblem(before, after) {
  if (demo) {
    const index = before
      ? rows.findIndex((x) => x.lc_number === before.lc_number)
      : -1;
    if (
      before &&
      (index < 0 || JSON.stringify(rows[index]) !== JSON.stringify(before))
    )
      throw Error("Problem has changed.");
    if (
      after &&
      rows.some((x, i) => i !== index && x.lc_number === after.lc_number)
    )
      throw Error("Problem number in use.");
    if (!after) rows.splice(index, 1);
    else if (!before) rows.push(after);
    else rows[index] = after;
    return after;
  }
  if (!before)
    return check(await db.from("problems").insert(after).select().single());
  const result = check(
    await db.rpc("dsa_change", { expected: before, replacement: after }),
  );
  if (!result.length)
    throw Error(
      "This problem changed on another device. Sync before trying again.",
    );
  return after ? result[0] : null;
}
async function change(before, after, action) {
  const owner = user?.id || "demo";
  const saved = await writeProblem(before, after);
  if (owner !== (user?.id || "demo")) return;
  changes.push({ before, after: saved, action });
  if (changes.length > 10) changes.shift();
  if (location.hash.startsWith("#problem/") && saved)
    history.replaceState(null, "", "#problem/" + saved.lc_number);
  await sync();
  note(action + " saved · Undo available above");
}
function undo() {
  const entry = changes.at(-1);
  if (!entry) return;
  const { before, after, action } = entry;
  popup(
    "Undo " + action.toLowerCase() + "?",
    `<p>${esc(displayTitle(before || after))}</p><p>${before ? (after ? "Restore the previous grade, review history and problem details." : "Restore this problem and its history.") : "Remove this newly added problem."}</p><small>Up to 10 changes in this tab. Reloading, signing out or importing clears undo history.</small>`,
    async () => {
      if (entry !== changes.at(-1)) throw Error("Undo history changed.");
      await writeProblem(after, before);
      changes.pop();
      if (location.hash.startsWith("#problem/") && before)
        history.replaceState(null, "", "#problem/" + before.lc_number);
      await sync();
      note("Change undone");
    },
    "Undo " + action.toLowerCase(),
  );
}

const gfgPages = new Map([
  ["segregate 0s and 1s", "problems/segregate-0s-and-1s5106/1"],
  [
    "maximum sum subarray with size k",
    "problems/max-sum-subarray-of-size-k5313/1",
  ],
  ["max sum subarray of size k", "problems/max-sum-subarray-of-size-k5313/1"],
  [
    "longest substring with k uniques",
    "problems/longest-k-unique-characters-substring0853/1",
  ],
  ["minimum sum subarray", "problems/smallest-sum-contiguous-subarray/1"],
  [
    "search in an almost sorted array",
    "problems/search-in-an-almost-sorted-array/1",
  ],
  ["overlapping intervals", "problems/overlapping-intervals--170633/1"],
  ["meeting rooms 2", "problems/attend-all-meetings-ii/1"],
  ["meeting rooms ii", "problems/attend-all-meetings-ii/1"],
  [
    "maximum cpu load from given list of jobs",
    "dsa/maximum-cpu-load-from-the-given-list-of-jobs/",
  ],
]);
function gfgUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (
      url.protocol === "https:" &&
      [
        "www.geeksforgeeks.org",
        "geeksforgeeks.org",
        "practice.geeksforgeeks.org",
      ].includes(url.hostname) &&
      !url.port &&
      /^\/(problems|dsa)\/[\w-]+/.test(url.pathname)
    )
      return "https://www.geeksforgeeks.org" + url.pathname;
  } catch {}
  return "";
}
function gfgLink(r) {
  const title = displayTitle(r)
    .replace(/\s*\(gfg\)\s*$/i, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  const path = gfgPages.get(title);
  const direct =
    gfgUrl(r.legacy.gfgUrl) ||
    (path ? "https://www.geeksforgeeks.org/" + path : "");
  const url =
    direct ||
    "https://www.google.com/search?q=" +
      encodeURIComponent("site:geeksforgeeks.org " + title);
  const label = !direct
    ? "Search GFG"
    : direct.includes("/dsa/")
      ? "GFG article"
      : "GFG";
  return (
    '<a class="lc" href="' +
    esc(url) +
    '" target="_blank" rel="noopener noreferrer">' +
    label +
    " ↗</a>"
  );
}
function leetcode(r) {
  if (r.legacy?.["LeetCode #"] === "N/A") return gfgLink(r);
  const slug = slugs[r.lc_number];
  const url = slug
    ? "problems/" + slug + "/"
    : "problemset/?search=" + encodeURIComponent(r.lc_number);
  return `<a class="lc" href="https://leetcode.com/${url}" target="_blank" rel="noopener noreferrer">${slug ? "LeetCode" : "Search LeetCode"} ↗</a>`;
}
function goalKey() {
  return "dsa-goal-" + (demo ? "demo" : user.id);
}
function goal() {
  return [1, 2, 3, 4, 5].includes(+localStorage.getItem(goalKey()))
    ? +localStorage.getItem(goalKey())
    : 3;
}
let planOpen = false,
  statsOpen = false;
function summary() {
  const today = day(),
    s = streak(rows, today, shift),
    target = goal();
  const { picks, done } = plan(rows, today, target, attempts, next);
  return `<div class="pulse"><span id="streak"><em>🔥 ${s.current}-day streak</em> · ${s.active ? "Today ✓" : "Practice today"}</span><button class="link" id="analytics" aria-expanded="${statsOpen}">Analytics ${statsOpen ? "−" : "+"}</button></div>
 <section id="metrics" ${statsOpen ? "" : "hidden"}>${statsOpen ? analytics(s) : ""}</section>
 <details class="daily" ${planOpen ? "open" : ""}><summary>Today’s plan <span>${done} / ${target} reviewed</span></summary>
 <div class="row"><label>Daily goal <select id="goal">${[1, 2, 3, 4, 5].map((n) => `<option ${n === target ? "selected" : ""}>${n}</option>`).join("")}</select></label><small>Counts distinct problems reviewed today</small></div>
 ${picks.map(({ r, reason, date }) => `<div class="pick"><div><a href="#problem/${r.lc_number}">${esc(displayTitle(r))}</a><br><small>${reason} · ${displayDate(date)}</small> ${leetcode(r)}</div>${btn("pick" + r.lc_number, "Review")}</div>`).join("") || "<p>" + (done >= target ? "Goal reached. Your next plan starts tomorrow." : "No more eligible problems today.") + "</p>"}
 <details><summary>Why these problems?</summary><p>Unrevised problems come first, oldest attempt first. Next come B and C together, then A in Hard, Medium, Easy order. Within each group, earlier due dates or last reviews come first. We skip future deadlines, today’s practice and graded problems still inside their review interval. Consecutive A reviews schedule the next attempt in 30, 45, 60, 75 days and so on. B (10 days) or C (7 days) resets the A streak for that problem.</p></details></details>`;
}
function bindSummary() {
  bindCalendar();
  const panel = $(".daily");
  panel.ontoggle = () => {
    if (panel.isConnected) planOpen = panel.open;
  };
  $("#goal").onchange = (e) => {
    localStorage.setItem(goalKey(), e.target.value);
    planOpen = true;
    draw();
  };
  for (const el of panel.querySelectorAll("button[id^=pick]"))
    click(el.id, () =>
      review(rows.find((r) => r.lc_number === Number(el.id.slice(4)))),
    );
  click("analytics", () => {
    statsOpen = !statsOpen;
    $("#metrics").hidden = !statsOpen;
    $("#analytics").setAttribute("aria-expanded", String(statsOpen));
    $("#analytics").textContent = statsOpen ? "Analytics −" : "Analytics +";
    if (statsOpen)
      $("#metrics").innerHTML = analytics(streak(rows, day(), shift));
    if (statsOpen) bindCalendar();
  });
}
function analytics(s) {
  const records = rows.map((r) => ({ r, events: attempts(r) }));
  const events = records.flatMap((x) => x.events),
    reviewed = records.filter((x) => x.events.length).length;
  const first = rows.filter((r) => typeof r.solved_independently === "boolean");
  const rate = (n, d) =>
    d ? Math.round((100 * n) / d) + "% (" + n + "/" + d + ")" : "—";
  const metrics = [
    ["Reviewed problems", reviewed],
    ["Unrevised", rows.length - reviewed],
    ["Best streak", s.best + " days"],
    [
      "Independent first solves",
      rate(first.filter((r) => r.solved_independently).length, first.length),
    ],
    [
      "Review success",
      rate(events.filter((e) => !e.failed).length, events.length),
    ],
    [
      "C → B → A",
      records.filter(
        ({ r, events }) =>
          gradeHistory(r, events).reduce(
            (i, x) => (i < 3 && x.category === "CBA"[i] ? i + 1 : i),
            0,
          ) === 3,
      ).length,
    ],
  ];
  const frequent = records
    .map(({ r, events }) => ({ r, n: events.filter((x) => x.failed).length }))
    .filter((x) => x.n)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 5 + i);
    const key = day(d).slice(0, 7);
    return [
      d.toLocaleDateString("en", { month: "short" }),
      rows.filter((r) => r.first_attempt?.startsWith(key)).length,
      events.filter((x) => String(x.date).startsWith(key)).length,
    ];
  });
  const max = Math.max(1, ...months.map(([, a, b]) => a + b));
  return `<article><div class="stats">${metrics.map(([k, v]) => `<div><small>${k}</small><strong>${v}</strong></div>`).join("")}</div>
 <p>${["Easy", "Medium", "Hard"].map((k) => k + " " + rows.filter((r) => r.difficulty === k).length).join(" · ")}<br>${["A", "B", "C", null].map((k) => (k || "Ungraded") + " " + rows.filter((r) => r.category === k).length).join(" · ")}</p>
 <h3>Monthly practice</h3><small><em>New problems</em> / <span class="blue">Reviews</span></small>
 ${months.map(([month, a, b]) => `<div class="month">${month}<span><i style="width:${(100 * a) / max}%"></i><i style="width:${(100 * b) / max}%"></i></span><small>${a} / ${b}</small></div>`).join("")}
 <h3>Most failed reviews</h3>${frequent.map(({ r, n }) => `<div class="pick"><a href="#problem/${r.lc_number}">${esc(displayTitle(r))}</a><small>${n} failed</small></div>`).join("") || "<p>No failed reviews recorded.</p>"}
 <p>${Object.entries(meanings)
   .map(([k, v]) => k + " · " + v)
   .join("<br>")}</p>
 <p><small>A new problem or any review counts once per calendar day. C → B → A counts problems with all three grades logged in that order.</small></p>
 <details id="calendar" ${calendarOpen ? "open" : ""}></details></article>`;
}

let topicSearch = "",
  topicSort = "Problems",
  selectedTopic = "",
  topicFilter = "All",
  calendarOffset = 0,
  selectedDay = "",
  calendarOpen = false,
  fromTopics = false;
function settingsPage() {
  const group = (name, tools) =>
    `<article><h3>${name}</h3>${tools
      .filter(Boolean)
      .map(
        ([id, label, help]) =>
          `<div class="settingRow">${btn(id, label)}<small>${help}</small></div>`,
      )
      .join("")}</article>`;
  main.innerHTML = `<section class="settings"><h2>Settings</h2>
  ${group("Account & reminders", [
    [
      "refresh",
      "Sync",
      demo
        ? "Refresh this temporary session."
        : "Load the latest changes from your account.",
    ],
    !demo && ["password", "Change password", "Update your sign-in password."],
    [
      "notify",
      "Daily reminders",
      demo
        ? "Sign in to enable reminders."
        : "Manage notifications on this device or download a calendar reminder.",
    ],
  ])}
  ${group("Export & recovery", [
    [
      "excel",
      "Export Excel",
      "Download your tracker and review history as a spreadsheet.",
    ],
    ["backup", "Backup JSON", "Save a copy of all your problems and reviews."],
    !demo && [
      "snapshots",
      "Auto backups",
      "Download or restore a daily snapshot from the last 14 days.",
    ],
    [
      "restore",
      "Import / restore",
      "Preview an Excel or JSON file. Confirming replaces matching problems.",
    ],
  ])}
  ${demo ? "" : '<article><h3>Explore the app</h3><div class="settingRow"><a class="demoLink" href="/?demo=1" target="_blank" rel="noopener noreferrer">Try demo ↗</a><small>Open sample problems in a new tab. Changes stay separate from your account.</small></div></article>'}
  <input hidden type=file accept=".json,.xlsx"></section>`;
  click("refresh", async () => {
    await sync();
    note(demo ? "Demo data refreshed" : "Synced with cloud");
  });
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
  if ($("#snapshots")) click("snapshots", snapshots);
  click("restore", () => $("[type=file]").click());
  $("[type=file]").onchange = safe(async (e) => {
    let file = e.target.files[0];
    e.target.value = "";
    if (file) await restore(file);
  });
}
function sideMenu() {
  let menu = $("#sideMenu");
  if (!menu) {
    menu = document.createElement("nav");
    menu.setAttribute("aria-label", "Pages");
    menu.id = "sideMenu";
    main.before(menu);
  }
  menu.innerHTML = `<a href="#library" aria-label="Practice dashboard" title="Practice dashboard"><svg viewBox="0 0 24 24"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg>Home</a><a href="#topics" aria-label="Topic overview" title="Topic overview"><svg viewBox="0 0 24 24"><path d="M3 21V3m0 18h19M8 17v-5m5 5V5m5 12V9"/></svg>Topics</a><a href="#weekly"><svg viewBox="0 0 24 24"><path d="M3 5h18v16H3zM3 10h18M8 2v6m8-6v6M7 15h4m2 0h4"/></svg>Weekly</a><a href="#blind"><svg viewBox="0 0 24 24"><path d="M3 3l18 18M10 5q7-1 12 7l-3 4M6 7l-4 5q7 10 15 6M9 10q-2 5 5 5"/></svg>Blind</a><a href="#settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/></svg>Settings</a>`;
  menu
    .querySelector(
      ["#topics", "#weekly", "#blind", "#settings"].includes(location.hash)
        ? '[href="' + location.hash + '"]'
        : '[href="#library"]',
    )
    .setAttribute("aria-current", "page");
}
const percent = (num, total) =>
  total ? Math.round((num * 100) / total) + "%" : "—";
function topicPage() {
  const groups = groupTopics(rows, attempts).map((t) => ({
      ...t,
      score: mastery(t.list, attempts, day()),
    })),
    overall = summarize(rows, attempts);
  main.innerHTML = `<section class="topics"><aside>Practice / Topics</aside><h2>Topic overview</h2>
 <p>Explore your problems by data structure and approach. Each problem counts once overall and once in every matching topic.</p>
 <div class="grid">${[
   ["Problems", overall.total],
   ["Revised", overall.reviewed],
   ["Unrevised", overall.unrevised],
 ]
   .map(([k, n]) => `<article><small>${k}</small><b>${n}</b></article>`)
   .join("")}</div>
 <details class="masteryInfo"><summary>How is mastery estimated?</summary><p>Only A counts toward mastery. B and C earn zero even when marked solved. If the latest grade is A, it earns 50 points plus up to 20 for recency, fading over 90 days. Each A in the last three graded reviews adds 10 points. Every problem in the topic counts equally. Unrevised problems and problems without a grade contribute zero points and are never marked as failures. An imported problem grade counts once, dated to its last imported review. Saved outcomes still determine the separate review success rate.</p></details>
 <div class="topicTools"><input type="search" id="topicSearch" aria-label="Find a topic" placeholder="Find a topic, e.g. sliding window" value="${esc(topicSearch)}"><select id="topicSort" aria-label="Sort topics">${["Problems", "Unrevised", "Most failures", "Lowest success", "Lowest mastery", "Name"].map((x) => `<option ${x === topicSort ? "selected" : ""}>${x}</option>`).join("")}</select></div>
 <div id="topicResults"></div><p><small>Based on LeetCode tags and title matches. Topics indicate relevant techniques, not verified mastery. Rates use review attempts only. A dash means no reviews yet.</small></p></section>`;
  function render() {
    const sorters = {
      Problems: (a, b) => b.total - a.total,
      Unrevised: (a, b) => b.unrevised - a.unrevised,
      "Most failures": (a, b) => b.failures - a.failures,
      "Lowest mastery": (a, b) => (a.score ?? 101) - (b.score ?? 101),
      "Lowest success": (a, b) =>
        (a.reviews ? a.success / a.reviews : 2) -
        (b.reviews ? b.success / b.reviews : 2),
      Name: () => 0,
    };
    const visible = groups
      .filter((t) =>
        t.name.toLowerCase().includes(topicSearch.trim().toLowerCase()),
      )
      .sort((a, b) => sorters[topicSort](a, b) || a.name.localeCompare(b.name));
    $("#topicResults").innerHTML =
      ["Data structures", "Approaches", "Other"]
        .map((kind) => {
          const subset = visible.filter((t) => t.kind === kind);
          return subset.length
            ? `<h3>${kind} <small>${subset.length}</small></h3><div class="topicCards">${subset
                .map(
                  (
                    t,
                  ) => `<button class="topicCard" data-topic="${esc(t.name)}" aria-expanded="${selectedTopic === t.name}"><span class="row"><strong>${esc(t.name)}</strong><small>${t.total} problem${t.total === 1 ? "" : "s"}</small></span>
    <span class="score">Mastery <em>${t.score === null ? "Not rated" : t.score + " / 100"}</em></span><span class="track"><i style="width:${t.score ?? 0}%"></i></span>
    <span class="row"><small>${t.reviewed} revised</small><small>${t.unrevised} unrevised</small></span>
    <span class="results"><span>${t.reviews}<small>Reviews</small></span><span><em>${t.success} · ${percent(t.success, t.reviews)}</em><small>Successful</small></span><span class="bad">${t.failures} · ${percent(t.failures, t.reviews)}<small>Failed</small></span></span></button>${selectedTopic === t.name ? '<article id="topicDetail"></article>' : ""}`,
                )
                .join("")}</div>`
            : "";
        })
        .join("") || "<p>No matching topics yet.</p>";
    for (const el of document.querySelectorAll("[data-topic]"))
      el.onclick = () => {
        selectedTopic =
          selectedTopic === el.dataset.topic ? "" : el.dataset.topic;
        topicFilter = "All";
        render();
        $("#topicDetail")?.scrollIntoView({ block: "nearest" });
      };
    const t = visible.find((t) => t.name === selectedTopic);
    if (t) detail(t);
  }
  function detail(t) {
    const matches = t.list
      .filter(
        (r) =>
          topicFilter === "All" ||
          (topicFilter === "Revised"
            ? !unrevised(r)
            : topicFilter === "Unrevised"
              ? unrevised(r)
              : attempts(r).some((x) => x.failed)),
      )
      .sort(oldest);
    $("#topicDetail").innerHTML =
      `<div class="row"><h3>${esc(t.name)}</h3>${btn("closeTopic", "Close", "link")}</div><nav>${["All", "Revised", "Unrevised", "With failures"].map((x) => `<button data-kind="${x}" class="${x === topicFilter ? "cta" : ""}">${x}</button>`).join("")}</nav>
   <div class="topicList">${matches.map((r) => `<div class="pick"><div><a href="#problem/${r.lc_number}">${esc(displayTitle(r))}</a> ${leetcode(r)}<br><small>${r.revisions.length} reviews · ${attempts(r).filter((x) => x.failed).length} failed · ${latestReview(r) ? "Last reviewed " + displayDate(latestReview(r)) : "First attempt " + displayDate(r.first_attempt)}</small></div>${btn("topicReview" + r.lc_number, "Review")}</div>`).join("") || "<p>No problems in this group.</p>"}</div>`;
    click("closeTopic", () => {
      selectedTopic = "";
      render();
    });
    for (const el of document.querySelectorAll("[data-kind]"))
      el.onclick = () => {
        topicFilter = el.dataset.kind;
        detail(t);
      };
    for (const r of matches)
      click("topicReview" + r.lc_number, () => review(r));
    for (const link of document.querySelectorAll('.topicList a[href^="#"]'))
      link.onclick = () => {
        fromTopics = true;
        history.replaceState({ libraryY: window.scrollY }, "", location.href);
      };
  }
  $("#topicSearch").oninput = (e) => {
    topicSearch = e.target.value;
    render();
  };
  $("#topicSort").onchange = (e) => {
    topicSort = e.target.value;
    render();
  };
  render();
}
const palette = ["#252e34", "#294f38", "#44884b", "#76bd52", "#b0f76b"];
function bindCalendar() {
  const root = $("#calendar");
  if (!root) return;

  const entries = new Map();
  function add(date, r, label) {
    if (!date || date > day()) return;
    if (!entries.has(date)) entries.set(date, []);
    entries.get(date).push({ r, label });
  }
  for (const r of rows) {
    add(r.first_attempt, r, "First attempt");
    for (const event of attempts(r))
      add(
        event.date,
        r,
        event.label + (event.category ? " · " + event.category : ""),
      );
  }
  const monday = shift(
    day(),
    -((new Date().getDay() + 6) % 7) - calendarOffset * 210,
  );
  const start = shift(monday, -203);
  const end = calendarOffset ? shift(monday, 6) : day();
  const dates = Array.from({ length: 210 }, (_, i) => shift(start, i));
  const count = (d) => entries.get(d)?.length || 0;
  const months = dates
    .filter((d, i) => i % 7 === 0)
    .map((d, i) =>
      i === 0 || d.slice(5, 7) !== dates[(i - 1) * 7].slice(5, 7)
        ? `<span style="grid-column:${i + 1}">${new Date(d + "T12:00").toLocaleDateString("en", { month: "short" })}</span>`
        : "",
    )
    .join("");
  if (!selectedDay || selectedDay < start || selectedDay > end)
    selectedDay = dates.filter(count).at(-1) || end;
  const describe = (d) =>
    new Date(d + "T12:00").toLocaleDateString("en", { weekday: "short" }) +
    " " +
    displayDate(d) +
    " · " +
    count(d) +
    " activit" +
    (count(d) === 1 ? "y" : "ies");
  root.innerHTML = `<summary>Activity · ${calendarOffset ? "Earlier weeks" : "Last 30 weeks"}</summary>
 <div class="row range"><small>${displayDate(start)} – ${displayDate(end)}</small><nav><button id="earlier" aria-label="Previous 30 weeks">←</button><button id="now">Today</button><button id="later" aria-label="Next 30 weeks" ${calendarOffset ? "" : "disabled"}>→</button></nav></div>
 <div class="calWrap"><div class="weekdays" aria-hidden="true"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span>Sun</span></div><div class="calScroll"><div class="calMonths">${months}</div><div class="calDays">${dates.map((d) => (d > end ? "<span></span>" : `<button data-day="${d}" title="${describe(d)}" aria-label="${describe(d)}" style="background:${palette[Math.min(4, count(d))]}"></button>`)).join("")}</div></div></div>
 <div class="row calKey"><small id="dayPeek"></small><small>Less ${palette.map((c) => `<i style="background:${c}"></i>`).join("")} More</small></div>
 <div id="dayDetail" aria-live="polite"></div>`;
  function pick(d) {
    selectedDay = d;
    for (const cell of root.querySelectorAll("[data-day]"))
      cell.setAttribute("aria-pressed", String(cell.dataset.day === d));
    $("#dayPeek").textContent = describe(d);
    $("#dayDetail").innerHTML =
      `<strong>${displayDate(d)}</strong>` +
      (entries
        .get(d)
        ?.map(
          ({ r, label }) =>
            `<div class="pick"><a href="#problem/${r.lc_number}">${esc(displayTitle(r))}</a><small>${esc(label)}</small></div>`,
        )
        .join("") || "<p>No practice recorded on this date.</p>");
  }
  for (const el of root.querySelectorAll("[data-day]")) {
    el.onclick = () => pick(el.dataset.day);
    el.onmouseenter = el.onfocus = () =>
      ($("#dayPeek").textContent = describe(el.dataset.day));
    el.onmouseleave = el.onblur = () =>
      ($("#dayPeek").textContent = describe(selectedDay));
  }
  pick(selectedDay);
  function move(offset, today = false) {
    calendarOffset = offset;
    selectedDay = today ? day() : "";
    bindCalendar();
  }
  click("earlier", () => move(calendarOffset + 1));
  click("later", () => move(Math.max(0, calendarOffset - 1)));
  click("now", () => move(0, true));
  const scroll = () => {
    const el = $(".calScroll");
    if (el) el.scrollLeft = el.scrollWidth;
  };
  if (root.open) scroll();
  root.ontoggle = () => {
    if (root.isConnected) {
      calendarOpen = root.open;
      if (root.open) scroll();
    }
  };
}

let allMistakes = false,
  weekOffset = 0,
  blindId = null,
  elapsed = 0,
  running = null,
  clockTimer;
const secondsText = (n) =>
  [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
function weekPage() {
  const today = day(),
    weekday = (new Date().getDay() + 6) % 7;
  const start = shift(today, -weekday - weekOffset * 7),
    end = shift(start, weekOffset ? 6 : weekday);
  const prior = shift(start, -7),
    priorEnd = shift(end, -7);
  const current = week(rows, attempts, start, end),
    previous = week(rows, attempts, prior, priorEnd);
  const rate = (x) => percent(x.successful, x.reviews);
  const range = (a, b) => displayDate(a) + " – " + displayDate(b);
  const measures = [
    ["New problems", "added"],
    ["Problems revised", "reviewed"],
    ["Total reviews", "reviews"],
    ["Successful", "successful"],
    ["Failed", "failed"],
    ["Success rate", rate],
    ["Active days", "days"],
    ["Grade improvements", "up"],
    ["Grade drops", "down"],
    ["Timed practice", (x) => (x.timed ? secondsText(x.seconds) : "—")],
  ];
  main.innerHTML = `<section class="weekly"><aside>Practice / Weekly</aside><div class="row"><h2>Weekly report</h2><nav>${btn("olderWeek", "←", "")} ${btn("thisWeek", "This week")} ${btn("newerWeek", "→")}</nav></div>
 <p>${range(start, end)}<br><small>Compared with ${range(prior, priorEnd)} · ${weekOffset ? "Monday to Sunday" : "Same days last week"}</small></p>
 <section class="grid">${[
   ["New", current.added],
   ["Reviews", current.reviews],
   ["Success", rate(current)],
 ]
   .map(([k, v]) => `<article><small>${k}</small><b>${v}</b></article>`)
   .join("")}</section>
 <article><table><thead><tr><th>Practice</th><th>${weekOffset ? "Selected" : "This week"}</th><th>Previous</th></tr></thead><tbody>${measures
   .map(([label, key]) => {
     const val = (obj) => (typeof key === "string" ? obj[key] : key(obj));
     return `<tr><td>${label}</td><td>${val(current)}</td><td>${val(previous)}</td></tr>`;
   })
   .join(
     "",
   )}</tbody></table><p><small>Grade changes compare consecutive graded reviews. Timed practice counts saved timers only.</small></p></article>
 <article><div class="row"><h3>Mistake analysis</h3>${btn("mistakeRange", allMistakes ? "Show selected week" : "Show all time", "link")}</div><small>${allMistakes ? "All time" : range(start, end)}</small><p>Open a reason to revisit the problems. Failures without a recorded reason stay untagged.</p>
 ${(allMistakes ? week(rows, attempts, "0001-01-01", today) : current).mistakes.map(([reason, items]) => `<details><summary>${esc(reason)} · ${items.length}</summary>${items.map(({ r, x }) => `<div class="pick"><a href="#problem/${r.lc_number}">${esc(displayTitle(r))}</a><small>${displayDate(x.date)} · ${x.failed ? "Failed" : "Solved"}</small></div>`).join("")}</details>`).join("") || "<small>No mistakes recorded for these dates.</small>"}</article></section>`;
  for (const [id, delta, label] of [
    ["olderWeek", 1, "Previous week"],
    ["newerWeek", -1, "Next week"],
    ["thisWeek", 0, "This week"],
  ]) {
    $("#" + id).setAttribute("aria-label", label);
    click(id, () => {
      weekOffset = delta ? Math.max(0, weekOffset + delta) : 0;
      weekPage();
    });
  }
  click("mistakeRange", () => {
    allMistakes = !allMistakes;
    weekPage();
  });
  $("#newerWeek").disabled = !weekOffset;
}
function resetClock() {
  clearInterval(clockTimer);
  running = null;
  elapsed = 0;
}
function clockValue() {
  return elapsed + (running === null ? 0 : Date.now() - running);
}
function pauseClock() {
  elapsed = clockValue();
  running = null;
}
function blindPage() {
  if (!rows.length) {
    main.innerHTML =
      "<h2>Blind practice</h2><p>Add a problem to get started.</p>";
    return;
  }
  let r = rows.find((x) => x.lc_number === blindId);
  if (!r) {
    resetClock();
    r = rows[Math.floor(Math.random() * rows.length)];
    blindId = r.lc_number;
  }
  const name = r.title.replace(/\s*\([ABC]\)\s*$/i, "");
  main.innerHTML = `<section class="blind"><aside>Practice / Blind</aside><h2>Blind practice</h2><p>Try the problem before revealing your previous attempts.</p><article><h2>${esc(name)}</h2>${leetcode(r)}
 <div class="stopwatch"><small>Optional timer</small><strong id="watch"></strong><nav>${btn("startClock", "Start")} ${btn("resetClock", "Reset", "link")}</nav></div>
 <div class="row">${btn("another", "Skip")} ${btn("finish", "Finish attempt", "cta")}</div><small id="timerTip">Time is saved with your review. Skipping discards it.</small></article></section>`;
  const tick = () => {
    if (!$("#watch")) return;
    $("#watch").textContent = secondsText(Math.floor(clockValue() / 1000));
    $("#startClock").textContent =
      running !== null ? "Pause" : elapsed ? "Resume" : "Start";
  };
  tick();
  clearInterval(clockTimer);
  clockTimer = setInterval(tick, 500);
  click("startClock", () => {
    if (running === null) running = Date.now();
    else pauseClock();
    tick();
  });
  click("resetClock", () => {
    elapsed = 0;
    running = null;
    tick();
  });
  $("#another").disabled = rows.length < 2;
  click("another", () => {
    const options = rows.filter((x) => x !== r);
    blindId = options[Math.floor(Math.random() * options.length)].lc_number;
    resetClock();
    blindPage();
  });
  click("finish", () => {
    pauseClock();
    tick();
    review(r, null, {
      seconds: elapsed ? Math.max(1, Math.floor(elapsed / 1000)) : null,
    });
  });
}
async function snapshots() {
  const owner = user?.id;
  if (!owner) return note("Automatic backups are available when signed in.");
  const list = check(
    await db
      .from("dsa_snapshots")
      .select("saved_on,saved_at,total")
      .order("saved_on", { ascending: false }),
  );
  if (owner !== user?.id) return;
  modal.innerHTML = `<div class="row"><h3>Automatic backups</h3>${btn("close", "✕", "link")}</div><p>Daily at 00:15 UTC · 14 days retained in Supabase. Download a separate copy for offline storage.</p><output></output>${list.map((s, i) => `<div class="pick"><div>${displayDate(s.saved_on)}<br><small>${s.total} problems</small></div><nav>${btn("copy" + i, "JSON", "link")}${btn("recover" + i, "Restore…")}</nav></div>`).join("") || "<p>No snapshots yet.</p>"}`;
  click("close", () => modal.close());
  modal.showModal();
  list.forEach((s, i) => {
    async function read() {
      const data = check(
        await db
          .from("dsa_snapshots")
          .select("problems")
          .eq("saved_on", s.saved_on)
          .single(),
      );
      if (owner !== user?.id || !modal.open || !$("#recover" + i))
        throw Error("Reopen backups to continue.");
      return JSON.stringify(data.problems);
    }
    click("copy" + i, async () =>
      download(await read(), "-snapshot-" + displayDate(s.saved_on) + ".json"),
    );
    click("recover" + i, async () => {
      const content = await read();
      modal.close();
      await restore(new File([content], "snapshot.json"), s.saved_on);
    });
  });
}

safe(async () => {
  if (demoOnly) return startDemo();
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
  return /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? date.split("-").reverse().join("-")
    : "Unknown date";
}
function parseDate(value) {
  if (!/^\d{2}-\d{2}-\d{4}$/.test(value)) return null;
  const iso = value.split("-").reverse().join("-");
  return day(new Date(iso + "T12:00")) === iso ? iso : null;
}
function setupDates(form) {
  for (const input of form.querySelectorAll("input[type=date]")) {
    const picker = input.cloneNode();
    picker.removeAttribute("name");
    picker.required = false;
    picker.tabIndex = -1;
    picker.style.cssText =
      "position:absolute;right:16px;bottom:32px;opacity:0;width:1px;height:1px;padding:0;margin:0;border:0;pointer-events:none";
    input.type = "text";
    input.dataset.date = "";
    input.placeholder = "DD-MM-YYYY";
    input.maxLength = 10;
    input.value = input.value ? displayDate(input.value) : "";
    input.oninput = () => {
      const iso = parseDate(input.value);
      input.setCustomValidity(
        input.value && !iso ? "Enter a valid date in DD-MM-YYYY format." : "",
      );
      picker.value = iso || "";
    };
    if (!picker.showPicker) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "📅";
    button.setAttribute(
      "aria-label",
      "Choose " + input.parentElement.textContent,
    );
    button.style.cssText =
      "position:absolute;right:4px;bottom:20px;width:auto;margin:0;padding:6px;background:transparent;border:none";
    input.parentElement.style.position = "relative";
    input.style.paddingRight = "44px";
    input.after(picker, button);
    button.onclick = () => picker.showPicker();
    picker.oninput = () => {
      input.value = picker.value ? displayDate(picker.value) : "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
  }
}
function problemPage(r) {
  const events = attempts(r),
    failed = events.filter((x) => x.failed).length;
  const code =
    r.legacy["LeetCode #"] === "N/A"
      ? r.legacy.Index
        ? "Tracker " + esc(r.legacy.Index)
        : "GFG"
      : "LeetCode #" + r.lc_number;
  main.innerHTML = `<section class="problem"><a class="back" href="${fromTopics ? "#topics" : "#library"}">← ${fromTopics ? "Topics" : "Problem library"}</a>
 <div class="row"><aside>${code} · ${esc(r.difficulty)}</aside><span class="badge ${esc(r.category)}">${r.category ? "Grade " + esc(r.category) : "Ungraded"}</span></div>
 <h2 tabindex="-1">${esc(displayTitle(r))}</h2>
 <div class="row"><p>Next review · ${displayDate(r.due_date)}</p><nav>${leetcode(r)}${btn("modify", "Edit") + btn("log", "Log review", "cta")}</nav></div>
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
 <ol>${[{ label: "First attempt", date: r.first_attempt, note: r.solved_independently == null ? "" : r.solved_independently ? "Solved independently" : "Solved with help" }, ...events].map((x, i) => `<li class="${i ? (x.failed ? "miss" : "pass") : "start"}"><div class="row"><b>${x.label}</b><time>${displayDate(x.date)}</time></div>${x.category ? "<small>" + (x.outcome === "hint" ? "With hints · " : x.outcome === "independent" ? "Independent · " : "") + "Grade " + esc(x.category) + "</small>" : ""}${x.mistake ? "<p>Mistake · " + esc(x.mistake) + "</p>" : ""}${x.blind ? "<p>Blind practice" + (x.seconds ? " · " + secondsText(x.seconds) : "") + "</p>" : ""}${x.note ? "<p>" + esc(x.note) + "</p>" : ""}</li>`).join("")}</ol>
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
  } else if (
    ["#topics", "#weekly", "#blind", "#settings"].includes(location.hash) &&
    history.state?.libraryY == null
  )
    window.scrollTo(0, 0);
  else if (history.state?.libraryY != null)
    window.scrollTo(0, history.state.libraryY);
});
