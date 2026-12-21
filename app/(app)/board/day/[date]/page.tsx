import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getContext } from '@/lib/context';
import { t } from '@/lib/i18n';
import { todayJakarta, addDays, monthStart, formatDay, formatTime } from '@/lib/dates';
import { loadMembers, loadEntries, byPersonDay } from '@/lib/board';
import Avatar, { Chevron } from '@/components/Avatar';

// Everyone in the group on one day: who read which chapters.
export default async function DayPage({ params }: { params: Promise<{ date: string }> }) {
  const { supabase, userId, profile, group, lang } = await getContext();
  const d = t(lang);
  const { date } = await params;
  const today = todayJakarta();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) notFound();

  const members = await loadMembers(supabase, group!.id);
  const entries = await loadEntries(supabase, members.map((m) => m.id), date, date, profile.bible_version);
  const grouped = byPersonDay(entries);
  const readers = members.filter((m) => grouped.has(m.id + '|' + date)).sort((a, b) => grouped.get(b.id + '|' + date)!.time.localeCompare(grouped.get(a.id + '|' + date)!.time));
  const waiting = members.filter((m) => !grouped.has(m.id + '|' + date));
  const prev = addDays(date, -1);
  const next = addDays(date, 1);

  return (
    <main className="page">
      <header className="row" style={{ marginLeft: -8, justifyContent: 'space-between' }}>
        <Link href={`/board?view=month&m=${monthStart(date)}`} aria-label={d.back} className="icon-btn" style={{ border: 0, background: 'transparent' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <div className="row" style={{ gap: 4 }}>
          <Link className="icon-btn" aria-label="Previous day" href={`/board/day/${prev}`}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg></Link>
          {next <= today && <Link className="icon-btn" aria-label="Next day" href={`/board/day/${next}`}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></Link>}
        </div>
      </header>
      <div>
        <p className="eyebrow">{group!.name}</p>
        <h1>{formatDay(date, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
        <p className="eyebrow">{readers.length} / {members.length} {lang === 'id' ? 'membaca' : 'read'}</p>
      </div>

      <section className="people">
        {readers.length === 0 && <p className="mute small" style={{ padding: 14 }}>{d.noReading}</p>}
        {readers.map((m) => {
          const row = grouped.get(m.id + '|' + date)!;
          return (
            <Link key={m.id} href={`/board/member/${m.id}?m=${monthStart(date)}`} className="person" style={{ alignItems: 'flex-start' }}>
              <Avatar name={m.name} url={m.avatar} me={m.id === userId} />
              <span className="who">
                <span className="name">{m.first}</span>
                <span>{row.refs.map((r, i) => <span key={i} className="ref-chip">{r}</span>)}</span>
              </span>
              <span className="time">{formatTime(row.time)}</span>
              <Chevron />
            </Link>
          );
        })}
      </section>

      {waiting.length > 0 && (
        <p className="small mute">{lang === 'id' ? 'Tidak membaca' : "Didn't read"}: {waiting.map((m) => m.first).join(', ')}</p>
      )}
    </main>
  );
}
