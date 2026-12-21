import Link from 'next/link';
import { getContext, getBooks, formatRef, type Entry } from '@/lib/context';
import { t } from '@/lib/i18n';
import { todayJakarta, addDays, addMonths, monthStart, daysInMonth, formatMonth, formatTime } from '@/lib/dates';
import GroupSwitcher from '@/components/GroupSwitcher';
import BoardGrid from './BoardGrid';

export default async function BoardPage({ searchParams }: { searchParams: Promise<{ m?: string; joined?: string }> }) {
  const { supabase, userId, profile, groups, group, lang } = await getContext();
  const d = t(lang);
  const sp = await searchParams;
  const today = todayJakarta();
  const thisMonth = monthStart(today);
  const month = sp.m && /^\d{4}-\d{2}-01$/.test(sp.m) && sp.m <= thisMonth ? sp.m : thisMonth;
  const isCurrent = month === thisMonth;
  const lastDay = isCurrent ? Number(today.slice(8)) : daysInMonth(month);
  const monthEnd = addDays(month, daysInMonth(month) - 1);

  const { data: memberRows } = await supabase.from('group_members')
    .select('user_id, role, profiles(display_name, avatar_url)').eq('group_id', group!.id);
  const members = (memberRows ?? []).map((m: any) => ({
    id: m.user_id as string, name: (m.profiles?.display_name as string) || '—', avatar: m.profiles?.avatar_url as string | null,
  })).sort((a, b) => (a.id === userId ? 1 : b.id === userId ? -1 : a.name.localeCompare(b.name)));
  const ids = members.map((m) => m.id);

  const feedFrom = addDays(today, -1);
  const [{ data: monthEntries }, { data: feedEntries }, books] = await Promise.all([
    supabase.from('reading_entries').select('user_id, read_date, book_code, chapter_from, chapter_to, verse_from, verse_to, created_at')
      .in('user_id', ids).gte('read_date', month).lte('read_date', monthEnd),
    supabase.from('reading_entries').select('user_id, read_date, book_code, chapter_from, chapter_to, verse_from, verse_to, created_at')
      .in('user_id', ids).gte('read_date', feedFrom).order('created_at', { ascending: false }),
    getBooks(supabase),
  ]);
  const bookMap = new Map(books.map((b) => [b.code, b]));
  const nameOf = new Map(members.map((m) => [m.id, m]));

  // Feed: one row per person per day, newest first.
  const feed = new Map<string, { user: string; day: string; refs: string[]; time: string }>();
  for (const e of (feedEntries ?? []) as Entry[]) {
    const k = e.user_id + e.read_date;
    const row = feed.get(k) ?? { user: e.user_id, day: e.read_date, refs: [], time: e.created_at };
    row.refs.unshift(formatRef(e, bookMap, profile.bible_version));
    feed.set(k, row);
  }
  const feedToday = [...feed.values()].filter((r) => r.day === today);
  const feedYesterday = [...feed.values()].filter((r) => r.day === addDays(today, -1));
  const readToday = new Set(feedToday.map((r) => r.user));
  const notYet = members.filter((m) => !readToday.has(m.id));

  // Grid data: refs per person per day.
  const cells: Record<string, Record<number, string[]>> = {};
  for (const e of (monthEntries ?? []) as Entry[]) {
    const day = Number(e.read_date.slice(8));
    ((cells[e.user_id] ??= {})[day] ??= []).push(formatRef(e, bookMap, profile.bible_version));
  }
  const perDay = Array.from({ length: lastDay }, (_, i) => members.filter((m) => cells[m.id]?.[i + 1]).length);
  const activeDays = perDay.filter(Boolean).length;
  const avg = activeDays ? Math.round((perDay.reduce((a, b) => a + b, 0) / activeDays) * 10) / 10 : 0;
  const myDays = Object.keys(cells[userId] ?? {}).length;

  const FeedRow = ({ r }: { r: { user: string; refs: string[]; time: string } }) => {
    const m = nameOf.get(r.user);
    return (
      <Link href={`/board/member/${r.user}?m=${thisMonth}`} className="row" style={{ padding: '10px 0' }}>
        <span className="avatar">{m?.avatar ? <img src={m.avatar} alt="" referrerPolicy="no-referrer" /> : m?.name.charAt(0)}</span>
        <span style={{ flex: 1 }}>
          <span style={{ display: 'block', fontWeight: 600, fontSize: 14 }}>{r.user === userId ? `${m?.name} (${lang === 'id' ? 'kamu' : 'you'})` : m?.name}</span>
          <span style={{ display: 'block', fontSize: 14 }}>{r.refs.join(' · ')}</span>
        </span>
        <span className="tiny mute">{formatTime(r.time)}</span>
      </Link>
    );
  };

  return (
    <main className="page">
      <header>
        <GroupSwitcher groups={groups} current={group!.id} />
        <div className="between" style={{ alignItems: 'center' }}>
          <h1>{formatMonth(month, lang)}</h1>
          <div className="row" style={{ gap: 4 }}>
            <Link className="icon-btn" aria-label="Previous month" href={`/board?m=${addMonths(month, -1)}`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
            </Link>
            {isCurrent ? <span className="icon-btn" aria-hidden="true" style={{ opacity: 0.4 }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg></span> : (
              <Link className="icon-btn" aria-label="Next month" href={`/board?m=${addMonths(month, 1)}`}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
              </Link>
            )}
          </div>
        </div>
      </header>

      {sp.joined && <p className="soft">{d.joined} {group!.name} 🎉</p>}

      {isCurrent && (
        <section className="card">
          <div className="between">
            <h2 style={{ fontSize: 16 }}>{d.readToday}</h2>
            <p className="small mute">{readToday.size} / {members.length}</p>
          </div>
          {feedToday.length === 0 ? <p className="small mute" style={{ paddingTop: 8 }}>—</p> : (
            <div className="list">{feedToday.map((r) => <FeedRow key={r.user} r={r} />)}</div>
          )}
          <p className="small mute" style={{ paddingTop: 10, borderTop: '1px solid var(--line)', marginTop: 4 }}>
            {notYet.length === 0 ? d.everyoneRead : `${d.notYetToday}: ${notYet.map((m) => (m.id === userId ? (lang === 'id' ? 'kamu' : 'you') : m.name.split(' ')[0])).join(', ')}`}
          </p>
          {feedYesterday.length > 0 && (
            <details style={{ marginTop: 8 }}>
              <summary className="small" style={{ cursor: 'pointer', minHeight: 32, color: 'var(--accent)', fontWeight: 600 }}>{d.readYesterday} ({feedYesterday.length})</summary>
              <div className="list">{feedYesterday.map((r) => <FeedRow key={r.user} r={r} />)}</div>
            </details>
          )}
        </section>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {[[isCurrent ? readToday.size : perDay.length ? Math.max(...perDay) : 0, isCurrent ? d.readersToday : 'max/day'], [avg, d.avgPerDay], [myDays, d.yourDays]].map(([v, l]) => (
          <div key={String(l)} className="card" style={{ padding: 12 }}>
            <p className="stat">{v}</p>
            <p className="tiny mute">{l}</p>
          </div>
        ))}
      </div>

      <BoardGrid
        members={members.map((m) => ({ id: m.id, name: m.id === userId ? `${m.name.split(' ')[0]} (${lang === 'id' ? 'kamu' : 'you'})` : m.name.split(' ')[0] }))}
        cells={cells} lastDay={lastDay} perDay={perDay} month={month} lang={lang}
      />
      <p className="tiny mute">{d.sortedNote}</p>
    </main>
  );
}
