import Link from 'next/link';
import { Chevron } from '@/components/Avatar';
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
