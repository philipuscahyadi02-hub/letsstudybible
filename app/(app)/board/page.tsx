import Flash from '@/components/Flash';
import Link from 'next/link';
import { getContext } from '@/lib/context';
import { t } from '@/lib/i18n';
import { todayJakarta, addDays, addMonths, monthStart, daysInMonth, formatMonth, formatDay, formatTime } from '@/lib/dates';
import { loadMembers, loadEntries, byPersonDay } from '@/lib/board';
import GroupSwitcher from '@/components/GroupSwitcher';
import Avatar, { Chevron } from '@/components/Avatar';

export default async function BoardPage({ searchParams }: { searchParams: Promise<{ view?: string; m?: string; joined?: string }> }) {
  const { supabase, userId, profile, groups, group, lang } = await getContext();
  const d = t(lang);
  const sp = await searchParams;
  const view = sp.view === 'month' ? 'month' : 'today';
  const today = todayJakarta();
  const thisMonth = monthStart(today);
  const month = view === 'month' && sp.m && /^\d{4}-\d{2}-01$/.test(sp.m) && sp.m <= thisMonth ? sp.m : thisMonth;
  const isCurrent = month === thisMonth;
  const monthLen = daysInMonth(month);
  const lastDay = isCurrent ? Number(today.slice(8)) : monthLen;
  const yesterday = addDays(today, -1);
  const you = lang === 'id' ? 'kamu' : 'you';

  const members = await loadMembers(supabase, group!.id);
  const ids = members.map((m) => m.id);
  const from = view === 'today' ? yesterday : month;
  const to = view === 'today' ? today : addDays(month, monthLen - 1);
  const entries = await loadEntries(supabase, ids, from, to, profile.bible_version);
  const grouped = byPersonDay(entries);

  const tabs = (
    <nav className="tabs" aria-label="Board view">
      <Link href="/board" aria-current={view === 'today' ? 'page' : undefined}>{d.today}</Link>
      <Link href="/board?view=month" aria-current={view === 'month' ? 'page' : undefined}>{lang === 'id' ? 'Bulan ini' : 'This month'}</Link>
    </nav>
  );

  if (view === 'today') {
    const readers = members
      .map((m) => ({ m, row: grouped.get(m.id + '|' + today) }))
      .filter((x) => x.row)
      .sort((a, b) => b.row!.time.localeCompare(a.row!.time));
    const waiting = members.filter((m) => !grouped.get(m.id + '|' + today));
    const yRows = members.map((m) => ({ m, row: grouped.get(m.id + '|' + yesterday) })).filter((x) => x.row);

    return (
      <main className="page">
        <header>
          <GroupSwitcher groups={groups} current={group!.id} />
          <h1>{d.today} · {readers.length} / {members.length}</h1>
          <p className="eyebrow">{lang === 'id' ? 'sudah baca hari ini · ketuk orang untuk detail' : 'have read today · tap a person for details'}</p>
        </header>
        {sp.joined && <Flash param="joined" cue="celebrate" tone="celebrate" text={`${d.joined} ${group!.name}`} />}
        {tabs}

        <section className="people">
          {readers.map(({ m, row }) => (
            <Link key={m.id} href={`/board/member/${m.id}`} className="person">
              <Avatar name={m.name} url={m.avatar} me={m.id === userId} />
              <span className="who">
                <span className="name">{m.first}{m.id === userId ? ` (${you})` : ''}</span>
                <span className="refs">{row!.refs.join(' · ')}</span>
              </span>
              <span className="time">{formatTime(row!.time)}</span>
              <Chevron />
            </Link>
          ))}
          {waiting.map((m) => (
            <Link key={m.id} href={`/board/member/${m.id}`} className="person waiting">
              <Avatar name={m.name} url={m.avatar} off />
              <span className="who"><span className="name">{m.first}{m.id === userId ? ` (${you})` : ''}</span><span className="refs" style={{ color: 'var(--mute)' }}>{lang === 'id' ? 'belum baca' : 'not yet'}</span></span>
              <Chevron />
            </Link>
          ))}
        </section>

        {yRows.length > 0 && (
          <>
            <div className="between" style={{ marginTop: 6 }}>
              <h2 style={{ fontSize: 16 }}>{d.yesterday}</h2>
              <Link href={`/board/day/${yesterday}`} className="small" style={{ color: 'var(--accent)', fontWeight: 700 }}>{lang === 'id' ? 'Lihat hari' : 'See day'} ›</Link>
            </div>
            <section className="people">
              {yRows.map(({ m, row }) => (
                <Link key={m.id} href={`/board/member/${m.id}`} className="person">
                  <Avatar name={m.name} url={m.avatar} me={m.id === userId} />
                  <span className="who"><span className="name">{m.first}</span><span className="refs">{row!.refs.join(' · ')}</span></span>
                  <Chevron />
                </Link>
              ))}
            </section>
          </>
        )}
      </main>
    );
  }

  // Month view: a strip of days (tap = everyone's chapters that day) and one row of dots per person.
  const days = Array.from({ length: lastDay }, (_, i) => addDays(month, i));
  const readersOn = (day: string) => members.filter((m) => grouped.has(m.id + '|' + day)).length;

  return (
    <main className="page">
      <header>
        <GroupSwitcher groups={groups} current={group!.id} />
        <div className="between" style={{ alignItems: 'center' }}>
          <h1>{formatMonth(month, lang)}</h1>
          <div className="row" style={{ gap: 4 }}>
            <Link className="icon-btn" aria-label="Previous month" href={`/board?view=month&m=${addMonths(month, -1)}`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
            </Link>
            {!isCurrent && (
              <Link className="icon-btn" aria-label="Next month" href={`/board?view=month&m=${addMonths(month, 1)}`}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
              </Link>
            )}
          </div>
        </div>
      </header>
      {tabs}

      <section>
        <p className="lbl">{lang === 'id' ? 'Ketuk hari untuk melihat bacaan semua orang' : "Tap a day to see everyone's chapters"}</p>
        <div className="days-strip" dir="rtl">
          {[...days].reverse().map((day) => {
            const n = readersOn(day);
            return (
              <Link key={day} href={`/board/day/${day}`} dir="ltr" className={`day-chip${n ? ' has' : ''}${day === today ? ' today' : ''}`} aria-label={`${formatDay(day, lang)}: ${n}`}>
                <span>{formatDay(day, lang, { weekday: 'short' })}</span>
                <b>{Number(day.slice(8))}</b>
                <span>{n}/{members.length}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="people">
        {members.map((m) => {
          const count = days.filter((day) => grouped.has(m.id + '|' + day)).length;
          return (
            <Link key={m.id} href={`/board/member/${m.id}?m=${month}`} className="person">
              <Avatar name={m.name} url={m.avatar} me={m.id === userId} />
              <span className="who">
                <span className="name" style={{ marginBottom: 6 }}>{m.first}{m.id === userId ? ` (${you})` : ''}</span>
                <span className="dots" aria-label={`${count} ${d.days}`}>
                  {Array.from({ length: monthLen }, (_, i) => {
                    const day = addDays(month, i);
                    return <i key={day} className={grouped.has(m.id + '|' + day) ? 'on' : day > today ? 'future' : ''} />;
                  })}
                </span>
              </span>
              <span className="stat" style={{ fontSize: 20 }}>{count}</span>
              <Chevron />
            </Link>
          );
        })}
      </section>
      <p className="tiny mute">{lang === 'id' ? 'Urut nama. Ketuk orang untuk melihat semua bacaannya.' : 'Sorted by name. Tap a person to see everything they read.'}</p>
    </main>
  );
}
