import Link from 'next/link';
import { getContext } from '@/lib/context';
import { loadNotes } from '@/lib/notes';
import GroupSwitcher from '@/components/GroupSwitcher';
import NoteCard from './NoteCard';
import Flash from '@/components/Flash';

export default async function NotesPage({ searchParams }: { searchParams: Promise<{ tab?: string; before?: string; saved?: string; deleted?: string }> }) {
  const { supabase, userId, profile, groups, group, lang } = await getContext();
  const sp = await searchParams;
  const mineTab = sp.tab === 'mine';
  const L = (en: string, id: string) => (lang === 'id' ? id : en);
  const isAdmin = group!.role !== 'member';
  const names = new Map(groups.map((g) => [g.id, g.name]));

  const { notes, more } = await loadNotes(
    supabase,
    mineTab ? { mine: userId, before: sp.before } : { groupId: group!.id, before: sp.before },
    profile.bible_version, userId,
  );
  const adminOf = new Set(groups.filter((g) => g.role !== 'member').map((g) => g.id));
  const nextHref = more ? `/notes?${mineTab ? 'tab=mine&' : ''}before=${encodeURIComponent(notes[notes.length - 1].created_at)}` : null;

  return (
    <main className="page">
      <header className="between" style={{ alignItems: 'flex-end' }}>
        <div>
          {!mineTab && <GroupSwitcher groups={groups} current={group!.id} />}
          <h1>{L('Notes', 'Catatan')}</h1>
        </div>
        <Link href={mineTab ? '/notes/new' : '/notes/new?share=1'} className="hero-btn amber" style={{ padding: '0 16px' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          {L('Write', 'Tulis')}
        </Link>
      </header>

      <nav className="tabs" aria-label={L('Notes', 'Catatan')}>
        <Link href="/notes" aria-current={!mineTab ? 'page' : undefined}>{L('Group sharing', 'Sharing grup')}</Link>
        <Link href="/notes?tab=mine" aria-current={mineTab ? 'page' : undefined}>{L('My notes', 'Catatanku')}</Link>
      </nav>

      {sp.saved && <Flash param="saved" text={L('Saved to your notes', 'Tersimpan di catatanmu')} />}
      {sp.deleted && <Flash param="deleted" cue="undo" text={L('Note deleted', 'Catatan dihapus')} />}

      {notes.length === 0 && !sp.before && (
        <section className="card empty">
          <p className="status-title" style={{ fontSize: 19 }}>
            {mineTab ? L('Your notes live here', 'Catatanmu ada di sini') : L('Nobody has shared yet', 'Belum ada yang sharing')}
          </p>
          <p className="mute">
            {mineTab
              ? L('Write what stood out from today’s chapter. Keep it private, or share it with your group.', 'Tulis apa yang berkesan dari pasal hari ini. Simpan untuk diri sendiri, atau bagikan ke grup.')
              : L(`Share what God spoke to you in today’s reading. ${group!.name} will see it here.`, `Bagikan apa yang Tuhan bicarakan lewat bacaan hari ini. ${group!.name} bisa melihatnya di sini.`)}
          </p>
          <Link href={mineTab ? '/notes/new' : '/notes/new?share=1'} className="btn" style={{ marginTop: 6 }}>{L('Write a note', 'Tulis catatan')}</Link>
        </section>
      )}

      <div className="notes">
        {notes.map((n) => (
          <NoteCard key={n.id} note={n} lang={lang} me={userId}
            isAdmin={!!n.group_id && adminOf.has(n.group_id)}
            groupName={mineTab && n.group_id && groups.length > 1 ? names.get(n.group_id) : undefined} />
        ))}
      </div>

      {(nextHref || sp.before) && (
        <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
          {sp.before && <Link href={mineTab ? '/notes?tab=mine' : '/notes'} className="btn-ghost">{L('Newest', 'Terbaru')}</Link>}
          {nextHref && <Link href={nextHref} className="btn-ghost">{L('Older notes', 'Catatan lebih lama')}</Link>}
        </div>
      )}
      {isAdmin && !mineTab && notes.length > 0 && <p className="tiny mute" style={{ textAlign: 'center' }}>{L('As an admin you can hide a note from the group with ⋯', 'Sebagai admin kamu bisa menyembunyikan catatan lewat ⋯')}</p>}
    </main>
  );
}
