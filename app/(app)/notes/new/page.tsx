import Link from 'next/link';
import { getContext } from '@/lib/context';
import { loadEntries, byPersonDay } from '@/lib/board';
import { addDays, formatDay, todayJakarta } from '@/lib/dates';
import NoteForm from '../NoteForm';

export default async function NewNotePage({ searchParams }: { searchParams: Promise<{ share?: string }> }) {
  const { supabase, userId, profile, groups, group, lang } = await getContext();
  const sp = await searchParams;
  const L = (en: string, id: string) => (lang === 'id' ? id : en);
  const today = todayJakarta();
  const entries = await loadEntries(supabase, [userId], addDays(today, -2), today, profile.bible_version);
  const map = byPersonDay(entries);
  const labels = [L('Today', 'Hari ini'), L('Yesterday', 'Kemarin'), formatDay(addDays(today, -2), lang, { weekday: 'short', day: 'numeric' })];
  const days = [0, -1, -2].map((n, i) => {
    const date = addDays(today, n);
    return { date, label: labels[i], refs: map.get(userId + '|' + date)?.refs ?? [] };
  });

  return (
    <main className="page">
      <header className="row">
        <Link href={sp.share ? '/notes' : '/notes?tab=mine'} className="icon-btn" aria-label={L('Back', 'Kembali')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <h1 style={{ fontSize: 24 }}>{L('New note', 'Catatan baru')}</h1>
      </header>
      <NoteForm lang={lang} groups={groups} defaultGroup={group!.id} days={days} share={sp.share === '1'} />
    </main>
  );
}
