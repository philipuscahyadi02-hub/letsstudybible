import Link from 'next/link';
import Flash from '@/components/Flash';
import { getContext, formatRef } from '@/lib/context';
import { t } from '@/lib/i18n';
import { loadMine } from '@/lib/today';
import { loadMembers } from '@/lib/board';
import { suggestNext } from '@/lib/reading';
import { addDays, formatDay, formatMonth, monthStart } from '@/lib/dates';
import BibleMap, { type BookRow } from './_flows/BibleMap';
import { StatsRow, WeekStrip, ReflectPrompt } from './_flows/Bits';

// Today: Classic layout with the Bible map as the main card — tap chapters on the map to log them.
export default async function TodayPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { supabase, userId, profile, group, lang } = await getContext();
  const d = t(lang);
  const { saved } = await searchParams;
  const mine = await loadMine(supabase, userId, group!.id);
  const { today, stats, books, days, list } = mine;
  const members = await loadMembers(supabase, group!.id);
  const bookMap = new Map(books.map((b) => [b.code, b]));

  // Open the book just finished (to celebrate and offer the next), else the latest book in progress,
  // else the book after the last reading.
  const justDone = mine.shelf.finished[0];
  const reading = mine.shelf.reading[0];
  const book = justDone && justDone.lastDone >= today && (!reading || justDone.lastDone >= reading.lastRead) ? justDone.code
    : reading ? reading.code : suggestNext(mine.last, books).book;

  const [{ data: rows }, { count: notesToday }] = await Promise.all([
    supabase.from('reading_entries').select('user_id, read_date, chapter_from, chapter_to, verse_from')
      .eq('book_code', book).in('user_id', members.map((m) => m.id)),
    supabase.from('reflections').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('read_date', today),
  ]);

  const todayRefs = list.filter((e) => e.read_date === today).map((e) => formatRef(e, bookMap, profile.bible_version));
  const firstName = (profile.display_name || '').split(' ')[0];
  const month = monthStart(today);
  const firstWeekday = (new Date(month + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const cells = [...Array.from({ length: firstWeekday }, () => null), ...Array.from({ length: stats.monthDays }, (_, i) => addDays(month, i))];

  // Recent readings by day (today is in the header line).
  const byDay = new Map<string, string[]>();
  for (const e of list) {
    if (e.read_date === today) continue;
    if (!byDay.has(e.read_date) && byDay.size >= 4) break;
    byDay.set(e.read_date, [...(byDay.get(e.read_date) ?? []), formatRef(e, bookMap, profile.bible_version)]);
  }

  return (
    <main className="page" style={{ paddingBottom: 190 }}>
      {saved && stats.loggedToday && <Flash param="saved" text={d.savedToast} />}
      <header>
        <p className="eyebrow">{formatDay(today, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{lang === 'id' ? `Halo, ${firstName}` : `Hi, ${firstName}`}</h1>
        {stats.loggedToday ? (
          <p className="today-line">
            <span className="today-check" aria-hidden="true">✓</span>
            <span style={{ flex: 1 }}>{todayRefs.join(' · ')}</span>
            <Link href={`/log?date=${today}`} className="pill green">{lang === 'id' ? 'Ubah' : 'Edit'}</Link>
          </p>
        ) : (
          <p className="small mute" style={{ marginTop: 4 }}>{lang === 'id' ? 'Belum ada bacaan hari ini — ketuk pasal yang kamu baca.' : 'Nothing logged yet today — tap the chapters you read.'}</p>
        )}
      </header>

      <BibleMap books={books} lang={lang} version={profile.bible_version} today={today} me={userId}
        members={members.map((m) => ({ id: m.id, first: m.first, name: m.name, avatar: m.avatar }))}
        initialBook={book} initialRows={(rows ?? []) as BookRow[]} stats={stats} recent={mine.recent} shelf={mine.shelf} />

      {stats.loggedToday && !notesToday ? <ReflectPrompt lang={lang} /> : null}
      <StatsRow stats={stats} lang={lang} />
      <WeekStrip days={days} today={today} lang={lang} best={stats.best} />

      <details className="card month-card">
        <summary className="between" style={{ cursor: 'pointer', listStyle: 'none' }}>
          <h2 style={{ fontSize: 15 }}>{formatMonth(month, lang)}</h2>
          <span className="tiny" style={{ color: 'var(--accent)', fontWeight: 600 }}>{d.nDays(stats.month)} ▾</span>
        </summary>
        <div className="cal" style={{ marginTop: 12 }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, i) => <span key={'h' + i} className="cal-head">{lang === 'id' ? 'SSRKJSM'[i] : w}</span>)}
          {cells.map((c, i) =>
            c === null ? <span key={'b' + i} className="blank" /> : (
              <span key={c} className={[days.has(c) ? 'on' : c < today ? 'missed' : '', c === today ? 'today' : '', c > today ? 'future' : ''].join(' ')}>
                {Number(c.slice(8))}
              </span>
            ),
          )}
        </div>
      </details>

      {byDay.size > 0 && (
        <section className="card">
          <h2 style={{ fontSize: 15, marginBottom: 4 }}>{d.recent}</h2>
          <div className="list">
            {[...byDay.entries()].map(([day, refs]) => (
              <div key={day} className="list-item">
                <span style={{ fontWeight: 500 }}>{refs.join(' · ')}</span>
                <span className="row" style={{ gap: 8 }}>
                  <span className="small mute" style={{ whiteSpace: 'nowrap' }}>{formatDay(day, lang, { day: 'numeric', month: 'short' })}</span>
                  {day >= addDays(today, -2) && <Link href={`/log?date=${day}`} className="pill green">{lang === 'id' ? 'Ubah' : 'Edit'}</Link>}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
