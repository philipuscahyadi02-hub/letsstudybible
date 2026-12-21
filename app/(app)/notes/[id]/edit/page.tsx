import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getContext } from '@/lib/context';
import { loadNotes } from '@/lib/notes';
import { formatDay } from '@/lib/dates';
import NoteForm from '../../NoteForm';

export default async function EditNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId, profile, groups, group, lang } = await getContext();
  const L = (en: string, idn: string) => (lang === 'id' ? idn : en);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { notes } = await loadNotes(supabase, { id }, profile.bible_version, userId);
  const note = notes[0];
  if (!note || note.user_id !== userId) notFound();

  return (
    <main className="page">
      <header className="row">
        <Link href={`/notes/${id}`} className="icon-btn" aria-label={L('Back', 'Kembali')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <h1 style={{ fontSize: 24 }}>{L('Edit note', 'Ubah catatan')}</h1>
      </header>
      <NoteForm lang={lang} groups={groups} defaultGroup={note.group_id ?? group!.id} days={[]} share={!!note.group_id}
        initial={{
          id: note.id, body: note.body, group_id: note.group_id, read_date: note.read_date, refs: note.refs,
          dateLabel: note.read_date ? formatDay(note.read_date, lang, { weekday: 'long', day: 'numeric', month: 'long' }) : null,
        }} />
    </main>
  );
}
