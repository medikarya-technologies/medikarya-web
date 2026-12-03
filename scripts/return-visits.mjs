// Read-only: do students come back after their first day? Counts only, no names, emails or ids.
//
//   node --env-file=.env.local scripts/return-visits.mjs
//
// A "day" is an India-time date on which the account signed up, opened a case (case_starts) or finished one
// (case_attempts). Browsing without opening a case leaves no row, so this undercounts visits, never overcounts.
// Test users ("dev_"), admins and advisor-link plays are left out, as in export-metrics.mjs. Guests on /try are
// counted separately, by their guest id (one per browser).

import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

async function all(table, columns) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(columns).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

const istDay = (when) => new Date(new Date(when).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400e3);

const [profiles, starts, attempts] = await Promise.all([
  all("user_profiles", "clerk_user_id, role, created_at"),
  all("case_starts", "clerk_user_id, created_at"),
  all("case_attempts", "user_id, created_at"),
]);

const admins = new Set(profiles.filter((p) => p.role === "admin").map((p) => p.clerk_user_id));
const isStudent = (id) => id?.startsWith("user_") && !admins.has(id);

// account -> day -> { started, finished }
const accounts = new Map();
const mark = (id, when, what) => {
  if (!accounts.has(id)) accounts.set(id, new Map());
  const days = accounts.get(id);
  const day = istDay(when);
  if (!days.has(day)) days.set(day, { started: false, finished: false });
  if (what) days.get(day)[what] = true;
};
for (const p of profiles) if (isStudent(p.clerk_user_id)) mark(p.clerk_user_id, p.created_at, null);
for (const s of starts) if (isStudent(s.clerk_user_id)) mark(s.clerk_user_id, s.created_at, "started");
for (const a of attempts) if (isStudent(a.user_id)) mark(a.user_id, a.created_at, "finished");

const today = istDay(Date.now());
const rows = [...accounts.values()].map((days) => {
  const list = [...days.keys()].sort();
  const first = list[0];
  const firstDay = days.get(first);
  const anyActivity = [...days.values()].some((d) => d.started || d.finished);
  // The first day the account did something with a case (sign-up alone does not count as playing).
  const playDays = list.filter((d) => days.get(d).started || days.get(d).finished);
  return {
    first,
    age: daysBetween(first, today),
    activeDays: list.length,
    played: anyActivity,
    playDays: playDays.length,
    finishedOnFirstPlayDay: playDays.length > 0 && days.get(playDays[0]).finished,
    gapToSecond: list.length > 1 ? daysBetween(list[0], list[1]) : null,
    lastSeenAgo: daysBetween(list.at(-1), today),
    firstDayOnlySignup: !firstDay.started && !firstDay.finished,
  };
});

const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : "-");
const line = (label, n, d) => console.log(`  ${label.padEnd(58)} ${String(n).padStart(4)}  ${d === undefined ? "" : pct(n, d)}`);

console.log(`\nReturn visits, as of ${today} (India time)\n`);
const n = rows.length;
console.log("Accounts");
line("student accounts", n);
line("ever opened or finished a case", rows.filter((r) => r.played).length, n);
line("signed up and never opened a case", rows.filter((r) => !r.played).length, n);

console.log("\nCame back (any day after the first)");
line("active on 2+ different days", rows.filter((r) => r.activeDays >= 2).length, n);
line("active on 3+ different days", rows.filter((r) => r.activeDays >= 3).length, n);
line("played on 2+ different days", rows.filter((r) => r.playDays >= 2).length, n);
line("played on 3+ different days", rows.filter((r) => r.playDays >= 3).length, n);

// Only accounts old enough to have had the chance to come back.
for (const window of [7, 30]) {
  const old = rows.filter((r) => r.age >= window);
  const back = old.filter((r) => r.gapToSecond !== null && r.gapToSecond <= window);
  console.log(`\nAccounts at least ${window} days old: ${old.length}`);
  line(`came back within ${window} days`, back.length, old.length);
}

console.log("\nFirst play day: finished a case vs only opened one");
const players = rows.filter((r) => r.playDays > 0);
const finished = players.filter((r) => r.finishedOnFirstPlayDay);
const quit = players.filter((r) => !r.finishedOnFirstPlayDay);
line("finished a case on their first play day", finished.length, players.length);
line("  of those, played again on another day", finished.filter((r) => r.playDays >= 2).length, finished.length);
line("only opened (did not finish) on their first play day", quit.length, players.length);
line("  of those, played again on another day", quit.filter((r) => r.playDays >= 2).length, quit.length);

const gaps = rows.map((r) => r.gapToSecond).filter((g) => g !== null).sort((a, b) => a - b);
if (gaps.length) {
  console.log("\nDays from first visit to second visit (accounts that came back)");
  const bucket = (lo, hi) => gaps.filter((g) => g >= lo && g <= hi).length;
  line("next day", bucket(1, 1), gaps.length);
  line("2-7 days", bucket(2, 7), gaps.length);
  line("8-30 days", bucket(8, 30), gaps.length);
  line("31+ days", bucket(31, 1e6), gaps.length);
  console.log(`  median gap: ${gaps[Math.floor(gaps.length / 2)]} days`);
}

console.log("\nStill around");
line("active in the last 7 days", rows.filter((r) => r.lastSeenAgo <= 7).length, n);
line("active in the last 30 days", rows.filter((r) => r.lastSeenAgo <= 30).length, n);

// Guests on /try: one id per browser, finished cases only.
const guestDays = new Map();
for (const a of attempts) {
  if (!a.user_id?.startsWith("guest:")) continue;
  if (!guestDays.has(a.user_id)) guestDays.set(a.user_id, new Set());
  guestDays.get(a.user_id).add(istDay(a.created_at));
}
const guests = [...guestDays.values()];
console.log("\nGuests on /try (finished plays, by browser)");
line("guest browsers that finished a case", guests.length);
line("finished on 2+ different days", guests.filter((d) => d.size >= 2).length, guests.length);

console.log("\nBy sign-up month: accounts / active on 2+ days");
const months = new Map();
for (const r of rows) {
  const m = r.first.slice(0, 7);
  if (!months.has(m)) months.set(m, [0, 0]);
  months.get(m)[0]++;
  if (r.activeDays >= 2) months.get(m)[1]++;
}
for (const [m, [all, back]] of [...months].sort()) console.log(`  ${m}  ${String(all).padStart(3)} / ${String(back).padStart(3)}  ${pct(back, all)}`);
console.log();
