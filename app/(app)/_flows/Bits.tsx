import Link from 'next/link';
import Avatar, { Chevron } from '@/components/Avatar';
import { addDays, formatDay } from '@/lib/dates';
import type { MyStats } from '@/lib/today';
import type { Lang } from '@/lib/i18n';

const tierName = (t: string) => ({ good_job: 'Good Job', great: 'Great', excellent: 'Excellent' } as Record<string, string>)[t] ?? t;
const Check = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);

export function StatsRow({ stats, lang }: { stats: MyStats; lang: Lang }) {
  const L = (en: string, id: string) => (lang === 'id' ? id : en);
  const next = stats.tiers.find((t) => stats.month < t.need);
  return (
    <div className="stats3">
      <div className="card stat-card">
        <p className="stat">{stats.streak}</p>
        <p className="tiny mute">{L('day streak', 'hari streak')}</p>
      </div>
      <div className="card stat-card">
        <p className="stat">{stats.month}<span className="stat-sub">/{stats.monthDays}</span></p>
        <p className="tiny mute">{L('this month', 'bulan ini')}</p>
      </div>
      <div className="card stat-card">
        <p className="stat" style={{ fontSize: next ? 24 : 18 }}>{next ? next.need - stats.month : '★'}</p>
        <p className="tiny mute">{next ? L(`to ${tierName(next.tier)}`, `hari ke ${tierName(next.tier)}`) : L('all tiers reached', 'semua tier tercapai')}</p>
      </div>
    </div>
  );
}

export function WeekStrip({ days, today, lang, best }: { days: Set<string>; today: string; lang: Lang; best: number }) {
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <section className="card">
      <div className="between" style={{ marginBottom: 12 }}>
        <h2 style={{ fontSize: 15 }}>{lang === 'id' ? '7 hari terakhir' : 'Last 7 days'}</h2>
        <p className="tiny mute">{lang === 'id' ? `Terbaik: ${best} hari` : `Best: ${best} ${best === 1 ? 'day' : 'days'}`}</p>
      </div>
      <div className="week">
        {week.map((day) => (
          <div key={day} className="week-day">
            <span className="tiny mute">{formatDay(day, lang, { weekday: 'narrow' })}</span>
            <span className={`dot${days.has(day) ? ' on' : ''}${day === today ? ' today' : ''}`}>{days.has(day) ? <Check /> : Number(day.slice(8))}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ReflectPrompt({ lang }: { lang: Lang }) {
  return (
    <Link href="/notes/new" className="card reflect-card">
      <span className="feat-ic" style={{ background: 'var(--amber-soft)', color: 'var(--amber-ink)' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z" /></svg>
      </span>
      <span style={{ flex: 1 }}>
        <b style={{ display: 'block' }}>{lang === 'id' ? 'Apa yang berkesan hari ini?' : 'What stood out today?'}</b>
        <span className="small mute">{lang === 'id' ? 'Tulis catatan singkat — simpan sendiri atau bagikan ke grup.' : 'Write a short note — keep it private or share it with your group.'}</span>
      </span>
      <Chevron />
    </Link>
  );
}

// Who in the group read today (Flow A's feed).
export function GroupToday({ lang, me, members, rows }: {
  lang: Lang; me: string;
  members: { id: string; name: string; first: string; avatar: string | null }[];
  rows: Map<string, string[]>;
}) {
  const L = (en: string, id: string) => (lang === 'id' ? id : en);
  const readers = members.filter((m) => rows.has(m.id));
  const waiting = members.filter((m) => !rows.has(m.id));
  return (
    <section>
      <div className="between" style={{ marginBottom: 8 }}>
        <p className="lbl" style={{ margin: 0 }}>{L('Your group today', 'Grupmu hari ini')}</p>
        <Link href="/board" className="small" style={{ color: 'var(--accent)', fontWeight: 700 }}>{readers.length}/{members.length} · {L('See board', 'Lihat papan')}</Link>
      </div>
      <div className="people">
        {readers.slice(0, 5).map((m) => (
          <Link key={m.id} href={`/board/member/${m.id}`} className="person">
            <Avatar name={m.name} url={m.avatar} me={m.id === me} />
            <span className="who"><span className="name">{m.id === me ? L('You', 'Kamu') : m.first}</span><span className="refs">{rows.get(m.id)!.join(' · ')}</span></span>
            <Chevron />
          </Link>
        ))}
        {readers.length === 0 && <p className="person mute small">{L('Nobody has logged yet today. Be the first!', 'Belum ada yang mencatat hari ini. Jadilah yang pertama!')}</p>}
        {waiting.length > 0 && (
          <div className="person waiting">
            <span className="av-stack">{waiting.slice(0, 4).map((m) => <Avatar key={m.id} name={m.name} url={m.avatar} off />)}</span>
            <span className="who"><span className="name">{L(`${waiting.length} not yet`, `${waiting.length} belum`)}</span></span>
          </div>
        )}
      </div>
    </section>
  );
}
