import { getBooks, tiersFor, type Entry } from '@/lib/context';
import { buildShelf } from '@/lib/reading';
import { todayJakarta, addDays, monthStart, daysInMonth, currentStreak, longestStreak } from '@/lib/dates';
import type { createClient } from '@/lib/supabase/server';

type Client = Awaited<ReturnType<typeof createClient>>;
export type MyStats = { streak: number; best: number; loggedToday: boolean; month: number; monthDays: number; tiers: { tier: string; need: number }[] };

// The signed-in member's reading history and the numbers every Today screen shows.
export async function loadMine(supabase: Client, userId: string, groupId: string) {
  const today = todayJakarta();
  const month = monthStart(today);
  const [{ data }, books, { data: rules }] = await Promise.all([
    supabase.from('reading_entries')
      .select('id, read_date, book_code, chapter_from, chapter_to, verse_from, verse_to, created_at')
      .eq('user_id', userId)
      .order('read_date', { ascending: false }).order('created_at', { ascending: false }),
    getBooks(supabase),
    supabase.from('tier_rules').select('effective_month, tier, min_days').eq('group_id', groupId),
  ]);
  const list = (data ?? []) as (Entry & { id: string })[];
  const days = new Set(list.map((e) => e.read_date));
  const monthDays = daysInMonth(today);
  const stats: MyStats = {
    streak: currentStreak(days, today),
    best: 0,
    loggedToday: days.has(today),
    month: [...days].filter((x) => x >= month).length,
    monthDays,
    tiers: tiersFor(rules ?? [], month, monthDays),
  };
  stats.best = Math.max(longestStreak(days), stats.streak);
  // Books in progress (not finished in the current round), most recent first — finished books drop out.
  const shelf = buildShelf(list, books);
  const recent = shelf.reading.slice(0, 6).map((r) => r.code);
  // Last reading = newest day, newest save, and within one save the furthest along in the Bible.
  const ord = new Map(books.map((b) => [b.code, b.ord]));
  const last = list.filter((e) => !e.verse_from).reduce<(typeof list)[number] | null>((a, e) => {
    if (!a) return e;
    const k = (x: typeof e) => [x.read_date, x.created_at.slice(0, 19), String(ord.get(x.book_code) ?? 0).padStart(3, '0'), String(x.chapter_to).padStart(3, '0')].join('|');
    return k(e) > k(a) ? e : a;
  }, null) ?? list[0] ?? null;
  // Chapters already logged on each of the last 3 days, per book (so the logger can show them).
  const logged: Record<string, Record<string, number[]>> = {};
  for (const e of list) {
    if (e.read_date < addDays(today, -2)) continue;
    const day = (logged[e.read_date] ??= {});
    const arr = (day[e.book_code] ??= []);
    for (let c = e.chapter_from; c <= e.chapter_to; c++) arr.push(c);
  }
  return { today, list, days, books, stats, recent, shelf, logged, last: last ? { book_code: last.book_code, chapter_to: last.chapter_to } : null };
}
