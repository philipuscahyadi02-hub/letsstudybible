import Link from 'next/link';
import Flash from '@/components/Flash';
import { getContext, getBooks, formatRef, tiersFor, type Entry } from '@/lib/context';
import { t } from '@/lib/i18n';
import { getFlow } from '@/lib/flow';
import TodayA from './_flows/TodayA';
import TodayB from './_flows/TodayB';
import { todayJakarta, addDays, monthStart, daysInMonth, currentStreak, longestStreak, formatDay, formatMonth } from '@/lib/dates';

const Check = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const flow = await getFlow();
  if (flow === 'a') return <TodayA />;
  if (flow === 'b') return <TodayB />;
  const { supabase, userId, profile, group, lang } = await getContext();
  const d = t(lang);
  const { saved } = await searchParams;
  const today = todayJakarta();
  const month = monthStart(today);

  const [{ data: entries }, books, { data: rules }, { count: notesToday }] = await Promise.all([
    supabase.from('reading_entries')
      .select('read_date, book_code, chapter_from, chapter_to, verse_from, verse_to, created_at')
      .eq('user_id', userId).gte('read_date', addDays(today, -400))
      .order('read_date', { ascending: false }).order('created_at', { ascending: true }),
    getBooks(supabase),
    supabase.from('tier_rules').select('effective_month, tier, min_days').eq('group_id', group!.id),
    supabase.from('reflections').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('read_date', today),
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
  const loggedToday = days.has(today);
  const todayRefs = list.filter((e) => e.read_date === today).map((e) => formatRef(e, bookMap, profile.bible_version));
  const firstName = (profile.display_name || '').split(' ')[0];

  // Last 7 days strip, oldest first.
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  // Month calendar, Monday first.
  const firstWeekday = (new Date(month + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const cells = [...Array.from({ length: firstWeekday }, () => null), ...Array.from({ length: monthDays }, (_, i) => addDays(month, i))];

  // Recent readings grouped by day (excluding today, which is in the status card).
  const byDay = new Map<string, string[]>();
  for (const e of list) {
    if (e.read_date === today) continue;
    const arr = byDay.get(e.read_date) ?? [];
    arr.push(formatRef(e, bookMap, profile.bible_version));
    byDay.set(e.read_date, arr);
    if (byDay.size > 4) break;
  }
  const recent = [...byDay.entries()].slice(0, 4);

  return (
    <main className="page">
      <header>
        <p className="eyebrow">{formatDay(today, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{lang === 'id' ? `Halo, ${firstName}` : `Hi, ${firstName}`}</h1>
      </header>

      {saved && loggedToday && <Flash param="saved" text={d.savedToast} />}

      {loggedToday ? (
        <section className="status done">
          <div className="row" style={{ gap: 12 }}>
            <span className="status-icon"><Check /></span>
            <div style={{ flex: 1 }}>
              <p className="status-title">{d.doneToday}</p>
              <p className="status-body">{todayRefs.join(' · ')}</p>
            </div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <Link href="/log" className="status-more">+ {d.addMore}</Link>
            <Link href={`/log?date=${today}`} className="status-more" style={{ background: 'transparent', border: '1px solid currentColor' }}>{lang === 'id' ? 'Ubah' : 'Edit'}</Link>
          </div>
        </section>
      ) : null}

      {loggedToday && !notesToday ? (
        <Link href="/notes/new" className="card reflect-card">
          <span className="feat-ic" style={{ background: 'var(--amber-soft)', color: 'var(--amber-ink)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z" /></svg>
          </span>
          <span style={{ flex: 1 }}>
            <b style={{ display: 'block' }}>{lang === 'id' ? 'Apa yang berkesan hari ini?' : 'What stood out today?'}</b>
            <span className="small mute">{lang === 'id' ? 'Tulis catatan singkat — simpan sendiri atau bagikan ke grup.' : 'Write a short note — keep it private or share it with your group.'}</span>
          </span>
          <svg className="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        </Link>
      ) : null}

      {loggedToday ? null : (
        <section className="status todo">
          <p className="status-title">{d.notYetTitle}</p>
          <p className="status-body">{d.notYetBody}</p>
          <Link className="btn btn-light" href="/log">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            {d.logToday}
          </Link>
        </section>
      )}

      <div className="stats3">
        <div className="card stat-card">
          <p className="stat">{streak}</p>
          <p className="tiny mute">{lang === 'id' ? 'hari streak' : streak === 1 ? 'day streak' : 'day streak'}</p>
        </div>
        <div className="card stat-card">
          <p className="stat">{readThisMonth}<span className="stat-sub">/{monthDays}</span></p>
          <p className="tiny mute">{d.monthLabel}</p>
        </div>
        <div className="card stat-card">
          <p className="stat" style={{ fontSize: next ? 24 : 18 }}>{next ? next.need - readThisMonth : '★'}</p>
          <p className="tiny mute">{next ? `${lang === 'id' ? 'hari ke' : 'to'} ${d.tiers[next.tier]}` : d.allTiers}</p>
        </div>
      </div>

      <section className="card">
        <div className="between" style={{ marginBottom: 12 }}>
          <h2 style={{ fontSize: 15 }}>{d.last7}</h2>
          <p className="tiny mute">{d.best}: {d.nDays(best)}</p>
        </div>
        <div className="week">
          {week.map((day) => (
            <div key={day} className="week-day">
              <span className="tiny mute">{formatDay(day, lang, { weekday: 'narrow' })}</span>
              <span className={`dot${days.has(day) ? ' on' : ''}${day === today ? ' today' : ''}`}>{days.has(day) ? <Check size={14} /> : Number(day.slice(8))}</span>
            </div>
          ))}
        </div>
      </section>

      <details className="card month-card">
        <summary className="between" style={{ cursor: 'pointer', listStyle: 'none' }}>
          <h2 style={{ fontSize: 15 }}>{formatMonth(month, lang)}</h2>
          <span className="tiny" style={{ color: 'var(--accent)', fontWeight: 600 }}>{d.nDays(readThisMonth)} ▾</span>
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

      {recent.length > 0 && (
        <section className="card">
          <h2 style={{ fontSize: 15, marginBottom: 4 }}>{d.recent}</h2>
          <div className="list">
            {recent.map(([day, refs]) => (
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
