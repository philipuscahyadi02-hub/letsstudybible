import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getContext } from '@/lib/context';
import { loadNotes, ago } from '@/lib/notes';
import Avatar from '@/components/Avatar';
import NoteCard from '../NoteCard';
import Flash from '@/components/Flash';
import { CommentActions, CommentForm } from '../NoteClient';

export default async function NotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ posted?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, userId, profile, groups, lang } = await getContext();
  const L = (en: string, idn: string) => (lang === 'id' ? idn : en);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { notes } = await loadNotes(supabase, { id }, profile.bible_version, userId);
  const note = notes[0];
  if (!note) notFound();
  const group = groups.find((g) => g.id === note.group_id);
  const isAdmin = !!group && group.role !== 'member';

  const { data: rows } = note.group_id
    ? await supabase.from('comments')
        .select('id, user_id, body, hidden_by, created_at, profiles!comments_user_id_fkey(display_name, avatar_url)')
        .eq('reflection_id', id).order('created_at')
    : { data: [] as any[] };
  const comments = (rows ?? []) as any[];

  return (
    <main className="page">
      <header className="row">
        <Link href={note.group_id ? '/notes' : '/notes?tab=mine'} className="icon-btn" aria-label={L('Back', 'Kembali')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <p className="eyebrow" style={{ fontWeight: 600 }}>{group ? group.name : L('Private note', 'Catatan pribadi')}</p>
      </header>

      {sp.posted && <Flash param="posted" text={L(`Shared with ${group?.name ?? 'your group'}`, `Dibagikan ke ${group?.name ?? 'grup'}`)} />}

      <NoteCard note={note} lang={lang} me={userId} isAdmin={isAdmin} full />

      {note.group_id && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p className="lbl" style={{ margin: 0 }}>{L('Comments', 'Komentar')}{comments.length ? ` · ${comments.length}` : ''}</p>
          {comments.length > 0 && (
            <div className="people">
              {comments.map((c) => (
                <div key={c.id} className={`comment${c.hidden_by ? ' hidden' : ''}`}>
                  <Avatar name={c.profiles?.display_name ?? '—'} url={c.profiles?.avatar_url} me={c.user_id === userId} />
                  <div className="who">
                    <p><b>{c.profiles?.display_name ?? '—'}</b> <span className="tiny mute">{ago(c.created_at, lang)}</span></p>
                    <p className="note-body" style={{ fontSize: 15 }}>{c.body}</p>
                    {c.hidden_by && <p className="tiny" style={{ color: 'var(--amber-ink)' }}>{L('Hidden by an admin', 'Disembunyikan admin')}</p>}
                    <CommentActions lang={lang} commentId={c.id} noteId={id} isAuthor={c.user_id === userId} isAdmin={isAdmin} hidden={!!c.hidden_by} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {!note.hidden_by && <CommentForm lang={lang} id={id} />}
        </section>
      )}
    </main>
  );
}
