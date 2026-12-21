import Link from 'next/link';
import { getContext, getBooks, formatRef, tiersFor, type Entry } from '@/lib/context';
import { t } from '@/lib/i18n';
import { todayJakarta, addDays, monthStart, daysInMonth, currentStreak, longestStreak, formatDay, formatMonth } from '@/lib/dates';

export default async function TodayPage() {
  const { supabase, userId, profile, group, lang } = await getContext();
  const d = t(lang);
  const today = todayJakarta();
  const month = monthStart(today);

  const [{ data: entries }, books, { data: rules }] = await Promise.all([
    supabase.from('reading_entries')
      .select('read_date, book_code, chapter_from, chapter_to, verse_from, verse_to, created_at')
      .eq('user_id', userId).gte('read_date', addDays(today, -400))
      .order('read_date', { ascending: false }).order('created_at', { ascending: false }),
    getBooks(supabase),
    supabase.from('tier_rules').select('effective_month, tier, min_days').eq('group_id', group!.id),
  ]);

  const list = (entries ?? []) as Entry[];
  const bookMap = new Map(books.map((b) => [b.code, b]));
  const days = new Set(list.map((e) => e.read_date));
  const streak = currentStreak(days, today);
  const best = Math.max(longestStreak(days), streak);
  const monthDays = daysInMonth(today);
  const readThisMonth = [...days].filter((x) => x >= month).length;
  const tiers = tiersFor(rules ?? [], month, monthDays);
  const next = tiers.find((x) => readThisMonth < x.need);
  const reached = [...tiers].reverse().find((x) => readThisMonth >= x.need);
  const goal = next?.need ?? monthDays;
  const loggedToday = days.has(today);

  // Calendar: Monday-first grid for the current month.
  const firstWeekday = (new Date(month + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: monthDays }, (_, i) => addDays(month, i)),
  ];

  // Recent readings grouped by day.
  const byDay = new Map<string, string[]>();
  for (const e of list.slice(0, 20)) {
    const arr = byDay.get(e.read_date) ?? [];
    arr.push(formatRef(e, bookMap, profile.bible_version));
    byDay.set(e.read_date, arr);
  }
  const recent = [...byDay.entries()].slice(0, 4);

  return (
    <main className="page">
      <header className="between" style={{ alignItems: 'center' }}>
        <div>
          <p className="eyebrow">{formatDay(today, lang, { weekday: 'short', day: 'numeric', month: 'short' })} · {group!.name}</p>
          <h1>{d.today}</h1>
        </div>
      </header>

      <section className="card">
        <div className="between">
          <p className="eyebrow">{d.currentStreak}</p>
          <p className="eyebrow">{d.best}: {best} {d.days}</p>
        </div>
        <p className="big" style={{ marginTop: 4 }}>{streak} {d.days}</p>
        <div className="bar" style={{ marginTop: 14 }}><i style={{ width: `${Math.min(100, Math.round((readThisMonth / goal) * 100))}%` }} /></div>
        <p className="small mute" style={{ marginTop: 8 }}>
          <b style={{ color: 'var(--ink)' }}>{readThisMonth} / {monthDays} {d.days}</b> {d.thisMonth}
          {' · '}
          {next ? d.moreTo(next.need - readThisMonth, d.tiers[next.tier]) : d.reachedTier(d.tiers[reached!.tier])}
        </p>
      </section>

      <Link className="btn" href="/log">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        {d.logToday}
      </Link>

      <section className="card">
        <div className="between" style={{ marginBottom: 10 }}>
          <h2 style={{ fontSize: 16 }}>{formatMonth(month, lang)}</h2>
          <p className="small mute">{loggedToday ? d.todayLogged : d.todayNotLogged}</p>
        </div>
        <div className="cal">
          {cells.map((c, i) =>
            c === null ? <span key={'b' + i} className="blank" /> : (
              <span key={c} className={[days.has(c) ? 'on' : '', c === today ? 'today' : '', c > today ? 'future' : ''].join(' ')}>
                {Number(c.slice(8))}
              </span>
            ),
          )}
        </div>
      </section>

      <section className="card">
        <h2 style={{ fontSize: 16, marginBottom: 4 }}>{d.recent}</h2>
        {recent.length === 0 ? <p className="mute small" style={{ paddingTop: 6 }}>{d.noReadings}</p> : (
          <div className="list">
            {recent.map(([day, refs]) => (
              <div key={day} className="list-item">
                <span style={{ fontWeight: 500 }}>{refs.join(' · ')}</span>
                <span className="small mute" style={{ whiteSpace: 'nowrap' }}>{formatDay(day, lang, { day: 'numeric', month: 'short' })}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
