// Shared reading logic for every design (Classic, Flow A, Flow B). Safe to import on server and client.
import type { Book } from '@/lib/context';

export type Passage = { book: string; from: number; to: number; vFrom?: number | null; vTo?: number | null };
type Client = { from: (t: string) => any };

// [3, 4, 5, 9] → [[3, 5], [9, 9]]
export function runs(chapters: Iterable<number>): [number, number][] {
  const sorted = [...new Set(chapters)].sort((a, b) => a - b);
  const out: [number, number][] = [];
  for (const n of sorted) {
    const last = out.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else out.push([n, n]);
  }
  return out;
}

// Chapters picked per book (+ any partial-chapter passages) → passages in Bible order.
export function toPassages(selection: Map<string, Set<number>>, partial: Passage[], books: Map<string, Book>): Passage[] {
  const whole = [...selection.entries()].flatMap(([book, set]) => runs(set).map(([from, to]) => ({ book, from, to })));
  const ord = (p: Passage) => books.get(p.book)?.ord ?? 0;
  return [...whole, ...partial].sort((a, b) => ord(a) - ord(b) || a.from - b.from);
}

export function bookLabel(b: Book | undefined, version: 'TB' | 'KJV') {
  return b ? (version === 'KJV' ? b.name_kjv : b.name_tb) : '';
}

export function passageLabel(p: Passage, books: Map<string, Book>, version: 'TB' | 'KJV') {
  const name = bookLabel(books.get(p.book), version);
  if (p.vFrom) return `${name} ${p.from}:${p.vFrom}${p.vTo ? '–' + p.vTo : ''}`;
  return `${name} ${p.from === p.to ? p.from : `${p.from}–${p.to}`}`;
}

export const chapterCount = (ps: Passage[]) => ps.reduce((s, p) => s + (p.vFrom ? 1 : p.to - p.from + 1), 0);

// The chapter after the reader's last one (next book when a book is finished, Genesis 1 to start).
export function suggestNext(last: { book_code: string; chapter_to: number } | null, list: Book[]): { book: string; ch: number } {
  if (last) {
    const b = list.find((x) => x.code === last.book_code);
    if (b && last.chapter_to < b.chapter_count) return { book: b.code, ch: last.chapter_to + 1 };
    if (b) {
      const nb = list.find((x) => x.ord === b.ord + 1) ?? list.find((x) => x.ord === 1);
      if (nb) return { book: nb.code, ch: 1 };
    }
  }
  return { book: 'Gen', ch: 1 };
}

// Saves passages for a day; when replacing a day (edit), inserts first, then removes the old rows.
export async function saveReadings(supabase: Client, date: string, passages: Passage[], replaceIds: string[] = []) {
  const rows = passages.map((p) => ({
    read_date: date, book_code: p.book, chapter_from: p.from,
    chapter_to: p.vFrom ? p.from : p.to, verse_from: p.vFrom ?? null, verse_to: p.vFrom ? p.vTo ?? null : null,
  }));
  const { data, error } = await supabase.from('reading_entries').insert(rows).select('id');
  if (error) return { error: error.message as string, ids: [] as string[] };
  if (replaceIds.length) {
    const { error: e2 } = await supabase.from('reading_entries').delete().in('id', replaceIds);
    if (e2) return { error: e2.message as string, ids: (data ?? []).map((r: any) => r.id as string) };
  }
  return { error: null, ids: (data ?? []).map((r: any) => r.id as string) };
}

export async function removeReadings(supabase: Client, ids: string[]) {
  if (!ids.length) return { error: null };
  const { error } = await supabase.from('reading_entries').delete().in('id', ids);
  return { error: error?.message ?? null };
}

// What a save unlocks, for celebration: a streak milestone or a tier reached this month.
export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];
export function celebrationFor(opts: { streakBefore: number; loggedTodayBefore: boolean; monthBefore: number; tiers: { tier: string; need: number }[] }) {
  if (opts.loggedTodayBefore) return null;
  const streak = opts.streakBefore + 1;
  const month = opts.monthBefore + 1;
  const tier = opts.tiers.find((t) => t.need === month);
  if (tier) return { kind: 'tier' as const, tier: tier.tier, streak };
  if (STREAK_MILESTONES.includes(streak)) return { kind: 'streak' as const, streak };
  return null;
}

// ---- Reading rounds: a book is "finished" when every chapter has been read since the last finish.
// Re-reading starts a new round, so a finished book's map empties again instead of staying green forever.
export type Chap = { read_date: string; chapter_from: number; chapter_to: number; verse_from?: number | null };

export function bookRound(rows: Chap[], total: number) {
  const sorted = rows.filter((r) => !r.verse_from).sort((a, b) => a.read_date.localeCompare(b.read_date));
  let current = new Set<number>();
  let rounds = 0;
  let lastDone: string | null = null;
  let lastRead: string | null = null;
  for (const r of sorted) {
    lastRead = r.read_date;
    for (let c = r.chapter_from; c <= r.chapter_to; c++) {
      current.add(c);
      if (current.size >= total) { rounds++; lastDone = r.read_date; current = new Set(); }
    }
  }
  return { current, rounds, lastDone, lastRead };
}

export type Shelf = {
  reading: { code: string; read: number; total: number; lastRead: string }[]; // in progress, most recent first
  finished: { code: string; rounds: number; lastDone: string }[];
};

export function buildShelf(entries: (Chap & { book_code: string })[], books: Book[]): Shelf {
  const byBook = new Map<string, Chap[]>();
  for (const e of entries) (byBook.get(e.book_code) ?? byBook.set(e.book_code, []).get(e.book_code)!).push(e);
  const reading: Shelf['reading'] = [];
  const finished: Shelf['finished'] = [];
  for (const [code, rows] of byBook) {
    const b = books.find((x) => x.code === code);
    if (!b) continue;
    const r = bookRound(rows, b.chapter_count);
    if (r.current.size > 0 && r.lastRead) reading.push({ code, read: r.current.size, total: b.chapter_count, lastRead: r.lastRead });
    if (r.rounds > 0 && r.lastDone) finished.push({ code, rounds: r.rounds, lastDone: r.lastDone });
  }
  reading.sort((a, z) => z.lastRead.localeCompare(a.lastRead));
  finished.sort((a, z) => z.lastDone.localeCompare(a.lastDone));
  return { reading, finished };
}
