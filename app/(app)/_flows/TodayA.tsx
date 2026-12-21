import { getContext } from '@/lib/context';
import { loadMine } from '@/lib/today';
import { loadMembers, loadEntries, byPersonDay } from '@/lib/board';
import { suggestNext, bookLabel } from '@/lib/reading';
import { formatDay } from '@/lib/dates';
import ContinueCard from './ContinueCard';
import { StatsRow, WeekStrip, ReflectPrompt, GroupToday } from './Bits';

// Flow A — Continue: today first, one tap to log the next chapter.
export default async function TodayA() {
  const { supabase, userId, profile, group, lang } = await getContext();
  const mine = await loadMine(supabase, userId, group!.id);
  const { today, stats, books, days } = mine;
  const members = await loadMembers(supabase, group!.id);
  const [entries, { count: notesToday }] = await Promise.all([
    loadEntries(supabase, members.map((m) => m.id), today, today, profile.bible_version),
    supabase.from('reflections').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('read_date', today),
  ]);
  const rows = new Map<string, string[]>();
  for (const [, r] of byPersonDay(entries)) rows.set(r.user, r.refs);
  const next = suggestNext(mine.last, books);
  const nb = books.find((b) => b.code === next.book)!;
  const first = (profile.display_name || '').split(' ')[0];

  return (
    <main className="page">
      <header>
        <p className="eyebrow">{formatDay(today, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{lang === 'id' ? `Halo, ${first}` : `Hi, ${first}`}</h1>
      </header>
      <ContinueCard lang={lang} today={today} book={next.book} bookName={bookLabel(nb, profile.bible_version)} ch={next.ch} maxCh={nb.chapter_count}
        stats={stats} todayRefs={rows.get(userId) ?? []} />
      {stats.loggedToday && !notesToday ? <ReflectPrompt lang={lang} /> : null}
      <StatsRow stats={stats} lang={lang} />
      <GroupToday lang={lang} me={userId} members={members} rows={rows} />
      <WeekStrip days={days} today={today} lang={lang} best={stats.best} />
    </main>
  );
}
