# DSA Command Center

**[Open the live app](https://dsa-command-center-rs.vercel.app/) · [Try the demo](https://dsa-command-center-rs.vercel.app/?demo=1) · [Screenshots](#screenshots)**

A practice tracker for LeetCode and GeeksforGeeks. Record your first attempt, revisit problems on a schedule, and see which topics you can solve independently.

| Start here | What you can do |
| --- | --- |
| [Try the demo](https://dsa-command-center-rs.vercel.app/?demo=1) | Explore six sample problems without an account. Reload to reset the session. |
| [Open your tracker](https://dsa-command-center-rs.vercel.app/) | Sign in or create an account and confirm your email to sync across devices. |
| [Developer guide](docs/development.md) | Build locally, run the tests and review deployment requirements. |

[![Sample dashboard with today's plan and the problem library](docs/dashboard.png)](https://dsa-command-center-rs.vercel.app/?demo=1)

**Already signed in?** Open [Settings](https://dsa-command-center-rs.vercel.app/#settings) → **Try demo** to explore in a separate tab. The demo link runs without connecting to your cloud account. On the sign-in page, **Try demo** opens sample data in the current tab.

## Screenshots

These screenshots show the live app with **synthetic practice history** imported into a temporary demo session. The [public demo](https://dsa-command-center-rs.vercel.app/?demo=1) starts with six problems. The examples below use 98 problems and 299 reviews to show how the reports work over time.

### Activity over 30 weeks

Select a day to see exactly which problems you attempted and how each review went. The selected day below includes two successful reviews and one failed attempt.

![Interactive 30-week heatmap with a selected day and its three review outcomes](docs/activity.png)

### Practice analytics

Compare new problems with repeat reviews across six months. The list beneath the chart highlights problems with the most failed attempts.

![Analytics showing review success, streaks, monthly practice and the five most frequently failed problems](docs/analytics.png)

### Topic mastery

A topic can have a high review success rate while many of its problems remain unrevised. The mastery bar and coverage counts show both sides of that gap.

![Topic cards showing mastery, review coverage and outcomes for arrays, hash tables, strings, trees and stacks](docs/topics.png)

### Weekly report

The example week had 16 reviews across six active days. The previous week had 11 reviews across four days. The report also tracks grade changes and time spent on timed attempts.

![Weekly comparison of reviews, solved and failed attempts, active days, grade changes and timed practice](docs/weekly.png)

<details>
<summary><strong>Mistake analysis and individual problem history</strong></summary>

Expand a mistake type to find the problems behind it. Open a problem to follow its grade changes and see when it comes up again.

![Weekly mistake analysis with three implementation errors expanded](docs/mistakes.png)

![Problem timeline showing the first attempt, a failed review and later successful attempts](docs/history.png)

</details>

<details>
<summary><strong>Blind practice and mobile dashboard</strong></summary>

Blind practice hides earlier results until you finish. On mobile, the navigation bar keeps the plan, topic reports and settings within reach.

![Blind practice showing a problem link and optional stopwatch](docs/blind.png)

<img src="docs/mobile.png" alt="Mobile dashboard showing a four-day streak and a completed daily goal" width="360">

</details>

## Getting started

1. **Add a problem.** Choose LeetCode and enter its number, or select GeeksforGeeks and optionally paste the problem URL. Record the title, difficulty, first attempt date, whether you solved it independently, and any notes. Dates use **DD-MM-YYYY**.
2. **Find it again.** Search by title or number. Select the problem name to open its timeline, or use the external link to practise. The app matches known LeetCode numbers and selected GFG titles. Unmatched entries get a search link. GFG articles are labelled because they may reveal solutions.
3. **Review it.** After another attempt, select **Review**, choose a grade and check the proposed next date. Save to update the schedule. The first attempt stays separate and new problems start ungraded.

## Review schedule

| Grade | How the attempt went | Next review |
| --- | --- | --- |
| **A** | You independently implemented a fully correct solution. | 30 days, then +15 days per consecutive A |
| **B** | You knew the approach but had implementation issues. | 10 days |
| **C** | The approach was incomplete or you could barely implement it. | 7 days |

### Spaced revision for consecutive A grades

Each problem has its own streak. The first A schedules the next review in **30 days**. Every consecutive A adds **15 days** to the interval, with no cap. Each interval starts on the date you actually reviewed the problem.

| Grades in order for one problem | Days until the next review after each grade |
| --- | --- |
| A → A → A → A → A | 30 → 45 → 60 → 75 → 90 |
| A → A → A → B → A | 30 → 45 → 60 → 10 → 30 |
| A → A → A → C → A | 30 → 45 → 60 → 7 → 30 |

**B always schedules 10 days and C always schedules 7 days.** Either grade resets the A streak, even if you ultimately solved a B attempt. The next A starts again at 30 days.

**Outcome and mastery are separate.** A is solved, C is failed, and B asks whether you ultimately solved it. A solved B counts in the review success rate. Only A earns mastery credit.

### Today’s plan and Due

Set a daily goal of **1–5 distinct problems** in Today's plan. The default is three. The browser remembers your goal. Reviewing one problem twice counts once toward it.

1. Unrevised problems come first, oldest first attempt first.
2. B and C share the next group with previously reviewed, ungraded problems.
3. A problems follow in Hard → Medium → Easy order.

Within a review group, earlier due dates or last reviews come first. The plan skips future due dates and problems attempted today. A graded problem without a due date waits for its grade interval. Suggestions never change saved records.

**Due** shows the full schedule, split into **Due now** and **Upcoming**. The dashboard's **Reviews** count includes every recorded review, including failed attempts.

### Problem library

| Filter | What appears first |
| --- | --- |
| All | Newest first attempts |
| Due | Earliest scheduled dates |
| Unrevised | Oldest problems with zero reviews |
| A, B, C | Least recently reviewed problems in the selected grade |
| First try · Solo | Independently solved problems, hardest first |
| First try · With help | Assisted first attempts, hardest first |

Both first-try filters show counts, use the oldest attempt to break difficulty ties and exclude unknown first-attempt outcomes. Later grades leave that first result intact.

### Quick commands

Type a command on Home and press **Run**. Add and review commands open a form for confirmation. Filter commands change the view immediately.

| Try | Result |
| --- | --- |
| `Add #42 Trapping Rain Water hard` | Prefill a LeetCode problem |
| `Revised #42 as B` | Open a review with grade B selected |
| `Show due` or `Show unrevised` | Filter the library |
| `Show A`, `Show B`, `Show C` or `Show all` | Switch grade filters or return to all problems |

## Progress and practice tools

Open these pages from the sidebar on desktop or the top navigation on mobile. The scheduling and analytics run locally without a paid AI API.

- **Streak and activity.** A new problem or any review, including a failed one, counts toward the local calendar day. Select a date in the 30-week activity grid to see each attempt. Browse earlier weeks or jump back to today.
- **Analytics.** Compare monthly additions and reviews, current and best streaks, difficulty and grade distributions, first-attempt independence, outcomes and frequently failed problems.
- **[Topics](https://dsa-command-center-rs.vercel.app/#topics).** Explore data structures and approaches, review counts, success and failure rates, and revised or unrevised problems. A problem can belong to several topics, so totals overlap. Classification uses a local LeetCode tag catalogue and title matches.
- **[Weekly report](https://dsa-command-center-rs.vercel.app/#weekly).** Compare Monday through today with the same weekdays last week. Browse completed weeks for full Monday–Sunday comparisons. See changes in grades, practice volume and timed attempts.
- **Mistake analysis.** Tag B or C attempts with a reason such as logic, implementation, edge cases or complexity. Revisit the attempt on its timeline or explore weekly and all-time breakdowns.
- **[Blind practice](https://dsa-command-center-rs.vercel.app/#blind).** Try a random problem with previous grades and history hidden. Start the optional timer, pause as needed and finish to log a review. Only a saved review records the elapsed time.

<details>
<summary><strong>How topic mastery is calculated</strong></summary>

Each problem contributes equally to its topic's average out of 100.

| Component | Points |
| --- | --- |
| Latest graded review is A | 50 |
| Recency of that A | Up to 20, decreasing to zero over 90 days |
| Consistency | 10 for each A among the last three graded reviews |

B and C earn no points themselves. An earlier A can still earn consistency points. Unrevised and ungraded problems contribute zero to the average without adding a failed attempt. An imported grade can count once against the last imported review.

</details>

## Reminders, sync and recovery

Open [Settings](https://dsa-command-center-rs.vercel.app/#settings) from the navigation bar for password changes, reminders, sync, exports, recovery and demo access.

**[Daily reminders](https://dsa-command-center-rs.vercel.app/#reminders)** run around 08:30 IST (03:00 UTC) when reviews are due. Enable notifications on each device and allow browser permission. Reminders can continue after sign-out until disabled. On iPhone, open the app from the Home Screen. The downloadable calendar alternative repeats daily, even when nothing is due.

| Tool | When to use it |
| --- | --- |
| Sync | Refresh cloud records manually. The app also syncs after writes and when it regains focus. |
| Edit and Undo | Correct a problem or undo up to ten recent single-record changes. Reloading, importing or signing out clears undo history. |
| Export Excel | Download a readable tracker with current grades beside titles, difficulty, platform number, first-attempt date and independence. Separate failed and successful columns expand beyond four as needed. |
| Backup JSON | Keep a portable copy of records and review history outside the database. |
| Import / restore | Preview an Excel or JSON import before confirming. Matching problem numbers are replaced and unrelated records remain. |
| Auto backups | Download or restore a daily cloud snapshot. The database keeps 14 UTC dates of nonempty snapshots, scheduled at 00:15 UTC. |

**Before restoring**, download a JSON backup. Bulk imports cannot be undone. The exported workbook contains a hidden **Problems** sheet for restoration. Editing the visible **DSA Tracker** sheet alone will not update that restoration data. Keep original workbooks if you need their exact formatting.
