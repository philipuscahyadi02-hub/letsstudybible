import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getContext, getBooks, formatRef, type Entry } from '@/lib/context';
import { t } from '@/lib/i18n';
import { todayJakarta, addDays, monthStart, daysInMonth, formatMonth, formatDay, currentStreak } from '@/lib/dates';

export default async function MemberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { supabase, profile, lang } = await getContext();
  const d = t(lang);
  const { id } = await params;
  const sp = await searchParams;
  const today = todayJakarta();
  const month = sp.m && /^\d{4}-\d{2}-01$/.test(sp.m) ? sp.m : monthStart(today);
  const monthEnd = addDays(month, daysInMonth(month) - 1);

  // RLS only returns this profile if you share a group with them.
  const { data: person } = await supabase.from('profiles').select('id, display_name, avatar_url').eq('id', id).maybeSingle();
  if (!person) notFound();

  const [{ data: monthRows }, { data: recentRows }, books] = await Promise.all([
    supabase.from('reading_entries').select('read_date, book_code, chapter_from, chapter_to, verse_from, verse_to, created_at')
      .eq('user_id', id).gte('read_date', month).lte('read_date', monthEnd).order('read_date', { ascending: false }).order('created_at'),
    supabase.from('reading_entries').select('read_date').eq('user_id', id).gte('read_date', addDays(today, -400)),
    getBooks(supabase),
  ]);
  const bookMap = new Map(books.map((b) => [b.code, b]));
  const byDay = new Map<string, string[]>();
  let chapters = 0;
  for (const e of (monthRows ?? []) as Entry[]) {
    const arr = byDay.get(e.read_date) ?? [];
    arr.push(formatRef(e, bookMap, profile.bible_version));
    byDay.set(e.read_date, arr);
    chapters += e.chapter_to - e.chapter_from + 1;
  }
  const streak = currentStreak(new Set((recentRows ?? []).map((r) => r.read_date as string)), today);

  return (
    <main className="page">
      <header className="row" style={{ marginLeft: -8 }}>
        <Link href={`/board?m=${month}`} aria-label={d.back} className="icon-btn" style={{ border: 0, background: 'transparent' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <span className="avatar">{person.avatar_url ? <img src={person.avatar_url} alt="" referrerPolicy="no-referrer" /> : person.display_name.charAt(0)}</span>
        <div>
          <h1 style={{ fontSize: 22 }}>{person.display_name}</h1>
          <p className="eyebrow">{formatMonth(month, lang)}</p>
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {[[byDay.size, d.daysRead], [chapters, d.chaptersWord], [streak, d.streak]].map(([v, l]) => (
          <div key={String(l)} className="card" style={{ padding: 12 }}>
            <p className="stat">{v}</p>
            <p className="tiny mute">{l}</p>
          </div>
        ))}
      </div>

      <section className="card">
        {byDay.size === 0 ? <p className="mute small">{d.noReading}</p> : (
          <div className="list">
            {[...byDay.entries()].map(([day, refs]) => (
              <div key={day} className="list-item">
                <span style={{ fontWeight: 500 }}>{refs.join(' · ')}</span>
                <span className="small mute" style={{ whiteSpace: 'nowrap' }}>{formatDay(day, lang)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
