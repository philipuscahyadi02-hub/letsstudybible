// Pure reporting logic for the Duet MCP server: takes plain rows, returns plain objects.
// No database or network access here, so it can be tested on its own.

export type Group = { id: string; name: string; created_at: string };
export type Member = { group_id: string; user_id: string; role: string; joined_at: string };
export type Profile = { id: string; display_name: string; created_at: string; reminders_on: Record<string, boolean> | null };
export type Entry = { user_id: string; read_date: string; book_code: string; chapter_from: number; chapter_to: number; verse_from: number | null; created_at: string };
export type Book = { code: string; ord: number; name_tb: string; name_kjv: string };
export type ReminderLog = { user_id: string; threshold: number; sent_at: string };

export type Data = {
  today: string; // YYYY-MM-DD in Asia/Jakarta
  groups: Group[];
  members: Member[];
  profiles: Profile[];
  entries: Entry[];
  books: Book[];
  reminders: ReminderLog[];
  version: 'TB' | 'KJV';
};

const TZ = 'Asia/Jakarta';
export function todayJakarta(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
}
const jakartaDate = (ts: string) => todayJakarta(new Date(ts));
const displayName = (s: string) => (s || '').trim() || 'Unnamed';

function streak(days: Set<string>, today: string): number {
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

function refOf(e: Entry, books: Map<string, Book>, version: 'TB' | 'KJV'): string {
  const b = books.get(e.book_code);
  const name = b ? (version === 'KJV' ? b.name_kjv : b.name_tb) : e.book_code;
  const ch = e.chapter_from === e.chapter_to ? `${e.chapter_from}` : `${e.chapter_from}-${e.chapter_to}`;
  return `${name} ${ch}${e.verse_from ? ' (part)' : ''}`;
}

const chapters = (e: Entry) => e.chapter_to - e.chapter_from + 1;

type PersonStats = {
  name: string; role: string; joined: string; last_read: string | null; days_idle: number;
  streak: number; days_read_this_month: number; chapters_this_month: number; chapters_in_window: number;
};

function personStats(d: Data, m: Member, windowStart: string): PersonStats {
  const prof = d.profiles.find((p) => p.id === m.user_id);
  const mine = d.entries.filter((e) => e.user_id === m.user_id);
  const days = new Set(mine.map((e) => e.read_date));
  const last = mine.reduce<string | null>((a, e) => (!a || e.read_date > a ? e.read_date : a), null);
  const month = d.today.slice(0, 8) + '01';
  const joined = jakartaDate(m.joined_at);
  return {
    name: displayName(prof?.display_name ?? ''),
    role: m.role,
    joined,
    last_read: last,
    days_idle: dayDiff(d.today, last ?? joined),
    streak: streak(days, d.today),
    days_read_this_month: [...days].filter((x) => x >= month && x <= d.today).length,
    chapters_this_month: mine.filter((e) => e.read_date >= month).reduce((s, e) => s + chapters(e), 0),
    chapters_in_window: mine.filter((e) => e.read_date >= windowStart).reduce((s, e) => s + chapters(e), 0),
  };
}

function pickGroups(d: Data, groupId?: string): Group[] {
  if (!groupId) return d.groups;
  const g = d.groups.filter((x) => x.id === groupId || x.name.toLowerCase() === groupId.toLowerCase());
  if (!g.length) throw new Error(`No group in scope matches "${groupId}". Call list_groups to see the groups.`);
  return g;
}

export function listGroups(d: Data) {
  const weekStart = addDays(d.today, -6);
  return {
    today: d.today,
    groups: d.groups.map((g) => {
      const ids = d.members.filter((m) => m.group_id === g.id).map((m) => m.user_id);
      const readers = (from: string) => new Set(d.entries.filter((e) => ids.includes(e.user_id) && e.read_date >= from).map((e) => e.user_id)).size;
      return { id: g.id, name: g.name, members: ids.length, read_today: readers(d.today), read_last_7_days: readers(weekStart), created: jakartaDate(g.created_at) };
    }),
  };
}

export function groupProgress(d: Data, args: { group_id?: string; days?: number }) {
  const days = clamp(args.days ?? 7, 1, 90);
  const windowStart = addDays(d.today, -(days - 1));
  return {
    today: d.today,
    window: { from: windowStart, to: d.today, days },
    groups: pickGroups(d, args.group_id).map((g) => {
      const people = d.members.filter((m) => m.group_id === g.id).map((m) => personStats(d, m, windowStart));
      people.sort((a, b) => b.days_read_this_month - a.days_read_this_month || b.chapters_this_month - a.chapters_this_month);
      return {
        id: g.id, name: g.name, members: people.length,
        read_today: people.filter((p) => p.last_read === d.today).length,
        chapters_in_window: people.reduce((s, p) => s + p.chapters_in_window, 0),
        people,
      };
    }),
  };
}

export function inactiveMembers(d: Data, args: { min_days?: number; group_id?: string }) {
  const min = clamp(args.min_days ?? 3, 1, 365);
  const out: { name: string; group: string; last_read: string | null; days_idle: number; reminder_emails_on: boolean; last_reminder: { threshold: number; sent: string } | null }[] = [];
  for (const g of pickGroups(d, args.group_id)) {
    for (const m of d.members.filter((x) => x.group_id === g.id)) {
      const s = personStats(d, m, d.today);
      if (s.days_idle < min) continue;
      const prof = d.profiles.find((p) => p.id === m.user_id);
      const r = d.reminders.filter((x) => x.user_id === m.user_id).sort((a, b) => b.sent_at.localeCompare(a.sent_at))[0];
      const on = prof?.reminders_on ?? {};
      out.push({
        name: s.name, group: g.name, last_read: s.last_read, days_idle: s.days_idle,
        reminder_emails_on: ['r3', 'r7', 'r30'].some((k) => on[k] !== false),
        last_reminder: r ? { threshold: r.threshold, sent: jakartaDate(r.sent_at) } : null,
      });
    }
  }
  out.sort((a, b) => b.days_idle - a.days_idle);
  return { today: d.today, min_days: min, count: out.length, members: out };
}

export function recentReadings(d: Data, args: { days?: number; group_id?: string }) {
  const days = clamp(args.days ?? 1, 1, 14);
  const from = addDays(d.today, -(days - 1));
  const books = new Map(d.books.map((b) => [b.code, b]));
  return {
    today: d.today, from,
    groups: pickGroups(d, args.group_id).map((g) => {
      const ids = new Set(d.members.filter((m) => m.group_id === g.id).map((m) => m.user_id));
      const rows = d.entries
        .filter((e) => ids.has(e.user_id) && e.read_date >= from)
        .sort((a, b) => b.read_date.localeCompare(a.read_date) || b.created_at.localeCompare(a.created_at))
        .map((e) => ({ date: e.read_date, name: displayName(d.profiles.find((p) => p.id === e.user_id)?.display_name ?? ''), reading: refOf(e, books, d.version), chapters: chapters(e) }));
      return { id: g.id, name: g.name, readings: rows };
    }),
  };
}

// Platform-level: everyone who signed up recently, whether or not they share a group with the owner.
// Names are included only when the server runs with scope "all"; otherwise only counts.
export function newSignups(d: Data & { allProfiles: Profile[]; allMembers: Member[]; scope: 'mine' | 'all' }, args: { days?: number }) {
  const days = clamp(args.days ?? 7, 1, 90);
  const from = addDays(d.today, -(days - 1));
  const fresh = d.allProfiles.filter((p) => jakartaDate(p.created_at) >= from).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const inGroup = (id: string) => d.allMembers.some((m) => m.user_id === id);
  const noGroupTotal = d.allProfiles.filter((p) => !inGroup(p.id)).length;
  return {
    today: d.today, from,
    total_accounts: d.allProfiles.length,
    accounts_without_a_group: noGroupTotal,
    new_signups: fresh.length,
    new_without_a_group: fresh.filter((p) => !inGroup(p.id)).length,
    ...(d.scope === 'all'
      ? { people: fresh.map((p) => ({ name: displayName(p.display_name), signed_up: jakartaDate(p.created_at), joined_a_group: inGroup(p.id) })) }
      : {}),
  };
}

export function dailyDigest(d: Data & { allProfiles: Profile[]; allMembers: Member[]; scope: 'mine' | 'all' }) {
  const prog = groupProgress(d, { days: 7 });
  return {
    today: d.today,
    groups: prog.groups.map((g) => ({
      name: g.name, members: g.members, read_today: g.read_today, chapters_last_7_days: g.chapters_in_window,
      top_this_month: g.people.slice(0, 3).map((p) => ({ name: p.name, days_read: p.days_read_this_month })),
    })),
    readings_today: recentReadings(d, { days: 1 }).groups.flatMap((g) => g.readings.map((r) => ({ group: g.name, ...r }))),
    idle_3_days_or_more: inactiveMembers(d, { min_days: 3 }).members,
    signups: newSignups(d, { days: 1 }),
    notes: [
      'Days are counted in Asia/Jakarta time.',
      'A partial chapter still counts as a chapter read, as in the app.',
    ],
  };
}

function clamp(n: number, lo: number, hi: number) {
  const x = Math.floor(Number(n));
  return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : lo;
}
