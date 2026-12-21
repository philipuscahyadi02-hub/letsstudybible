import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getContext } from '@/lib/context';
import { t } from '@/lib/i18n';
import { todayJakarta, addDays, addMonths, monthStart, daysInMonth, formatMonth, formatDay, formatTime, currentStreak } from '@/lib/dates';
import { loadEntries, byPersonDay } from '@/lib/board';
import Avatar from '@/components/Avatar';

// One person's reading: today in big type, then every day of the month with its chapters.
export default async function MemberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { supabase, userId, profile, lang } = await getContext();
  const d = t(lang);
  const { id } = await params;
  const sp = await searchParams;
  const today = todayJakarta();
  const thisMonth = monthStart(today);
  const month = sp.m && /^\d{4}-\d{2}-01$/.test(sp.m) && sp.m <= thisMonth ? sp.m : thisMonth;
  const monthEnd = addDays(month, daysInMonth(month) - 1);

  const { data: person } = await supabase.from('profiles').select('id, display_name, avatar_url').eq('id', id).maybeSingle();
  if (!person) notFound();

  const [monthEntries, todayEntries, { data: streakRows }] = await Promise.all([
    loadEntries(supabase, [id], month, monthEnd, profile.bible_version),
    month === thisMonth ? Promise.resolve(null) : loadEntries(supabase, [id], today, today, profile.bible_version),
    supabase.from('reading_entries').select('read_date').eq('user_id', id).gte('read_date', addDays(today, -400)),
  ]);
  const todays = (todayEntries ?? monthEntries).filter((e) => e.read_date === today);
  const days = [...byPersonDay(monthEntries).values()].sort((a, b) => b.day.localeCompare(a.day));
  const chapters = monthEntries.reduce((s, e) => s + e.chapters, 0);
  const streak = currentStreak(new Set((streakRows ?? []).map((r) => r.read_date as string)), today);
  const isMe = id === userId;
  const first = person.display_name.split(' ')[0];

  // Books read this month with chapter counts.
  const books = new Map<string, number>();
  for (const e of monthEntries) {
    const bookName = e.ref.replace(/\s[\d:–-]+$/, '');
    books.set(bookName, (books.get(bookName) ?? 0) + e.chapters);
  }

  return (
    <main className="page">
      <header className="row" style={{ marginLeft: -8 }}>
        <Link href="/board" aria-label={d.back} className="icon-btn" style={{ border: 0, background: 'transparent' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <span className="eyebrow">{d.board}</span>
      </header>

      <section className="hero">
        <div className="row" style={{ gap: 14 }}>
          <Avatar name={person.display_name} url={person.avatar_url} me={isMe} lg />
          <div>
            <h1 style={{ fontSize: 24 }}>{person.display_name}</h1>
            <p className="small">{isMe ? (lang === 'id' ? 'Ini kamu' : "That's you") : formatMonth(month, lang)}</p>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginTop: 16 }}>
          {[[streak, lang === 'id' ? 'hari streak' : 'day streak'], [days.length, d.daysRead], [chapters, d.chaptersWord]].map(([v, l]) => (
            <div key={String(l)} style={{ background: 'var(--brand-2)', borderRadius: 14, padding: '10px 12px' }}>
              <p className="stat" style={{ color: 'var(--on-brand)' }}>{v}</p>
              <p className="tiny" style={{ opacity: 0.75 }}>{l}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={todays.length ? 'status done' : 'card'}>
        <p className="lbl" style={{ color: 'inherit', opacity: 0.75, marginBottom: 6 }}>{d.today}</p>
        {todays.length ? (
          <>
            <div>{todays.map((e, i) => <span key={i} className="ref-chip" style={{ background: 'var(--surface)', fontSize: 18 }}>{e.ref}</span>)}</div>
            <p className="tiny" style={{ marginTop: 8, opacity: 0.8 }}>{lang === 'id' ? 'dicatat' : 'logged'} {formatTime(todays[todays.length - 1].created_at)}</p>
          </>
        ) : (
          <p style={{ fontWeight: 600 }}>{isMe ? d.todayNotLogged : `${first} ${lang === 'id' ? 'belum baca hari ini' : "hasn't read yet today"}`}</p>
        )}
      </section>

      {books.size > 0 && (
        <section>
          <p className="lbl">{lang === 'id' ? 'Kitab bulan ini' : 'Books this month'}</p>
          <div>{[...books.entries()].map(([b, n]) => <span key={b} className="pill green" style={{ margin: '0 6px 6px 0', fontSize: 13 }}>{b} · {n} {d.chaptersWord}</span>)}</div>
        </section>
      )}

      <section>
        <div className="between" style={{ alignItems: 'center', marginBottom: 8 }}>
          <p className="lbl" style={{ marginBottom: 0 }}>{formatMonth(month, lang)}</p>
          <div className="row" style={{ gap: 4 }}>
            <Link className="icon-btn" style={{ width: 36, height: 36 }} aria-label="Previous month" href={`/board/member/${id}?m=${addMonths(month, -1)}`}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg></Link>
            {month < thisMonth && <Link className="icon-btn" style={{ width: 36, height: 36 }} aria-label="Next month" href={`/board/member/${id}?m=${addMonths(month, 1)}`}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></Link>}
          </div>
        </div>
        <div className="people">
          {days.length === 0 && <p className="mute small" style={{ padding: 14 }}>{d.noReading}</p>}
          {days.map((row) => (
            <div key={row.day} className="timeline-day">
              <div className="when"><span>{formatDay(row.day, lang, { weekday: 'short' })}</span><b>{Number(row.day.slice(8))}</b></div>
              <div>{row.refs.map((r, i) => <span key={i} className="ref-chip">{r}</span>)}</div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
