# DSA Command Center

**[Open the live app ↗](https://dsa-command-center-rs.vercel.app/)** · [Topics](https://dsa-command-center-rs.vercel.app/#topics) · [Weekly report](https://dsa-command-center-rs.vercel.app/#weekly) · [Blind practice](https://dsa-command-center-rs.vercel.app/#blind)

Track LeetCode and GeeksforGeeks problems, decide what to review today, and see which topics you can solve independently. The app works on desktop and mobile. Scheduling, commands and analytics run without a paid AI API.

**Try it without an account.** Open the live app and select **Try demo**. The demo uses temporary sample problems. Sign up and confirm your email to save your own practice across devices.

[![Demo dashboard showing the streak, daily goal and recommended problems with Review buttons](docs/dashboard.png)](https://dsa-command-center-rs.vercel.app/)

## Your first practice session

1. **Add a problem.** Choose LeetCode and enter its number, or select GeeksforGeeks and optionally paste the problem URL. Record the title, difficulty, first attempt date, whether you solved it independently, and any notes. Dates use **DD-MM-YYYY**.
2. **Find it again.** Search by title or number. Select the problem name to open its timeline, or use the external link to practise. The app matches known LeetCode numbers and selected GFG titles. Unmatched entries get a search link. GFG articles are labelled because they may reveal solutions.
3. **Review it.** After another attempt, select **Review**, choose a grade and check the proposed next date. Save to update the schedule. The first attempt stays separate and new problems start ungraded.

## Review schedule

| Grade | How the attempt went | Next review |
| --- | --- | --- |
| **A** | You independently implemented a fully correct solution. | 30 days |
| **B** | You knew the approach but had implementation issues. | 10 days |
| **C** | The approach was incomplete or you could barely implement it. | 7 days |

Each saved review replaces the current grade and sets a new due date from the **review date**. For example, a C problem reviewed as A on 05-01-2027 moves to A and becomes due on 04-02-2027. If a later attempt drops to C, the next interval returns to seven days.

**Outcome and mastery are separate.** A is solved, C is failed, and B asks whether you ultimately solved it. A solved B counts in the review success rate. Only A earns mastery credit.

### Today's plan and Due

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

Open [Settings](https://dsa-command-center-rs.vercel.app/#settings) from the navigation bar for password changes, reminders, sync, exports and recovery.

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

## Development

The frontend uses JavaScript, CSS, esbuild and ExcelJS. Supabase provides authentication, PostgreSQL storage and owner-specific row-level security. Vercel serves the web app and runs the scheduled Web Push endpoint.

### Run locally

Use Node.js 24 or newer, npm and Python 3. Run these commands from the repository root.

```sh
npm ci
npm run build
python3 -m http.server 8021 --bind 127.0.0.1 --directory public
```

Open [localhost](http://127.0.0.1:8021) and choose **Try demo** for temporary records. The static server serves the frontend only. Rebuild after editing the JavaScript.

### Tests

With the local server running, use a second terminal. Browser tests expect Chromium at `/usr/bin/chromium`.

```sh
node --test practice.test.cjs topics.test.cjs insights.test.cjs
node test.cjs http://127.0.0.1:8021
```

For mocked backup and push tests, serve the same build on port 8022 and run `node snapshots.test.cjs` in another terminal.

### Hosting and data boundaries

- [Vercel configuration](vercel.json) builds `public/` and schedules [the reminder handler](api/remind.js). Keep `CRON_SECRET` and `VAPID_PRIVATE` in production environment variables. Rotation requires the matching database digest and public push key.
- The checked-in client configuration points to the hosted Supabase project. For an independent deployment, configure your own project, auth redirects, allowed connections in the content security policy, push keys and reminder origin.
- The SQL files document changes to an existing database. A fresh deployment also needs the base problems table and owner policies. The original verified import was a one-time operation. [Record changes](changes.sql) check the previously read row, and [snapshots](snapshots.sql) use a scheduled database job.
- [Scheduling](practice.cjs), [topic grouping](topics.cjs), [reports and mastery](insights.cjs) and [legacy workbook parsing](tracker.cjs) are separate modules. The [LeetCode link index](slugs.json) and [topic catalogue](catalog.json) are local snapshots.
- Keep private keys, credentials, personal workbooks and account exports out of Git.
