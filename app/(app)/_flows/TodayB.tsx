import { getContext } from '@/lib/context';
import { loadMine } from '@/lib/today';
import { loadMembers } from '@/lib/board';
import { suggestNext } from '@/lib/reading';
import { formatDay } from '@/lib/dates';
import BibleMap, { type BookRow } from './BibleMap';
import { StatsRow, WeekStrip, ReflectPrompt } from './Bits';

// Flow B — Bible map: start from the book, see what's read, tap chapters to mark them.
export default async function TodayB() {
  const { supabase, userId, profile, group, lang } = await getContext();
  const mine = await loadMine(supabase, userId, group!.id);
  const { today, stats, books, days } = mine;
  const members = await loadMembers(supabase, group!.id);
  const book = mine.last ? mine.last.book_code : suggestNext(null, books).book;
  const [{ data: rows }, { count: notesToday }] = await Promise.all([
    supabase.from('reading_entries').select('user_id, read_date, chapter_from, chapter_to, verse_from')
      .eq('book_code', book).in('user_id', members.map((m) => m.id)),
    supabase.from('reflections').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('read_date', today),
  ]);
  const first = (profile.display_name || '').split(' ')[0];

  return (
    <main className="page" style={{ paddingBottom: 190 }}>
      <header>
        <p className="eyebrow">{formatDay(today, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{lang === 'id' ? `Halo, ${first}` : `Hi, ${first}`}</h1>
        <p className="small mute" style={{ marginTop: 4 }}>
          {stats.loggedToday
            ? (lang === 'id' ? '✓ Kamu sudah membaca hari ini' : '✓ You’ve read today')
            : (lang === 'id' ? 'Belum ada bacaan hari ini' : 'Nothing logged yet today')}
        </p>
      </header>
      <BibleMap books={books} lang={lang} version={profile.bible_version} today={today} me={userId}
        members={members.map((m) => ({ id: m.id, first: m.first, name: m.name, avatar: m.avatar }))}
        initialBook={book} initialRows={(rows ?? []) as BookRow[]} stats={stats} recent={mine.recent} />
      {stats.loggedToday && !notesToday ? <ReflectPrompt lang={lang} /> : null}
      <StatsRow stats={stats} lang={lang} />
      <WeekStrip days={days} today={today} lang={lang} best={stats.best} />
    </main>
  );
}
