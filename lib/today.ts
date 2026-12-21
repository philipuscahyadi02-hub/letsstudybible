import { getBooks, tiersFor, type Entry } from '@/lib/context';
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
      .eq('user_id', userId).gte('read_date', addDays(today, -400))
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
  // Recent distinct books, newest first.
  const recent: string[] = [];
  for (const e of list) { if (!recent.includes(e.book_code)) recent.push(e.book_code); if (recent.length >= 6) break; }
  const last = list.find((e) => !e.verse_from) ?? list[0] ?? null;
  return { today, list, days, books, stats, recent, last: last ? { book_code: last.book_code, chapter_to: last.chapter_to } : null };
}
