# Dsa-command-center
Helps in tracking dsa questions and it's revision

## Development

Run `npm ci && npm run build`, serve public on localhost port 8021 and run `node test.cjs` with Chromium installed. Use Node 24 or newer. Tests use temporary demo data. The browser uses the project publishable key with authenticated row-level security. Never commit account data, workbooks, service keys or environment files.

## Hosting

Vercel builds public and serves api/remind.js. The existing Supabase project has problems and owner policies, plus the changes recorded in migration.sql and claim.sql. These were already applied. Keep CRON_SECRET and VAPID_PRIVATE in production environment variables. Rotating them also requires updating the digest in dsa_due and the matching public push key in config.json. The daily job runs at 03:00 UTC. Devices must grant push permission. Sync runs after writes, on focus and via Sync.

## Data

The one-time import requires a matching verified email. The app preserves raw master rows in legacy. Original N/A identifiers use 1000000 plus tracker index internally. Only explicit title suffixes populate historical grades. Imported due dates remain empty. New graded reviews schedule future practice. JSON restore merges by problem number, replacing matches. Excel contains Problems, Reviews and original tracker values. Keep the original workbook for its formatting and metadata.

## Daily practice

Open Today’s plan to set a local goal of 1–5 distinct reviews (default 3). The client ranks overdue and due items by deadline, then unscheduled failed attempts, then other unscheduled work by oldest practice date. It skips future deadlines and problems practiced today. Previously graded unscheduled problems must have waited at least their grade interval. Recommendations alone never modify the database.

Each review replaces the current grade and schedules from the chosen review date. A means a fully correct independent implementation (30 days). B means a known approach with implementation trouble (10 days). C means a partial approach or little to no implementation (7 days). B records the final outcome separately. C is always failed. A successful retry of a C is graded A or B. Future dates appear under Upcoming in Due. Old reviews without explicit outcomes retain the previous display convention.

A local calendar day counts once toward the streak for any first attempt or review, including failures. Analytics includes current and best streaks, monthly activity, grade and difficulty counts, review outcomes and common failures. Direct links use the public frontend number and slug index from https://leetcode.com/api/problems/all/ stored in slugs.json. Unknown numbers open search. Non-LeetCode entries omit the link.

The changes.sql migration is already applied. dsa_change uses invoker privileges and checks the owner's previously read row before modifying it. Undo stores up to ten single-record operations in tab memory. Reloading, importing or signing out clears that history. Use backups for bulk recovery. Test logic with node practice.test.cjs and browser flows with node test.cjs after building and serving.

## Topics and activity

The #topics route joins local practice records to the public LeetCode problemsetQuestionListV2 tag catalogue (catalog.json maps problem numbers to indices in tags). Title matches handle common unnumbered problems and intervals. Tags describe possible approaches. Counts overlap between topics. Counts of reviewed problems include any attempt. Success and failure percentages divide outcomes by all review attempts in that topic. No tracker data goes to LeetCode for classification. Run node topics.test.cjs for aggregation tests.

Under Analytics, Activity shows 30 Monday-based weeks at a time. Select any day for first attempts and individual reviews. The arrows browse earlier or later weeks and Today returns to the current date.

## Insights and private recovery

The Weekly route compares Monday through the current local day with the same weekdays last week. Earlier weeks use Monday through Sunday. Mistake tags are optional for B and C and appear on the problem timeline and in the weekly or all-time breakdown. Missing reasons stay untagged. The Blind route picks a problem at random and hides tracker history until the attempt ends. The timer is optional, held in memory, and stored only with an explicitly logged review. Leaving the route pauses timing.

Only A counts toward mastery. B and C earn zero even when marked solved. If the latest grade is A, it earns 50 points plus up to 20 for recency, fading over 90 days. Each A in the last three graded reviews adds 10 points. Scores are averaged across problems with graded reviews. An imported problem grade counts once, dated to its last imported review. Other ungraded attempts are excluded. Not rated means no reviewed problem in this topic has a grade. Saved outcomes still determine the separate review success rate.

The one-time verified import has finished. Sign-in now reads problems without running the claim function. snapshots.sql was applied to Supabase. A pg_cron job stores a separate nonempty per-user snapshot at 00:15 UTC daily, retaining 14 UTC dates. Only the owner's authenticated session may read it. The Auto backups tool offers JSON download or an explicit merge confirmation before restoring by problem number. For protection from database loss keep an independent download.

Run node insights.test.cjs for report tests. With the built site served at http://127.0.0.1:8022, node snapshots.test.cjs uses mock API responses to test restore confirmation without accessing Supabase.
