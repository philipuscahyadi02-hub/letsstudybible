import Link from 'next/link';
import Avatar from '@/components/Avatar';
import { ago, type Note } from '@/lib/notes';
import { formatDay } from '@/lib/dates';
import type { Lang } from '@/lib/i18n';
import { AmenButton, NoteMenu } from './NoteClient';

const L = (lang: Lang, en: string, id: string) => (lang === 'id' ? id : en);

export default function NoteCard({ note, lang, me, isAdmin, groupName, full }: {
  note: Note; lang: Lang; me: string; isAdmin: boolean; groupName?: string; full?: boolean;
}) {
  const shared = !!note.group_id;
  const hidden = !!note.hidden_by;
  const mine = note.user_id === me;
  const edited = new Date(note.updated_at).getTime() - new Date(note.created_at).getTime() > 60_000;
  return (
    <article className={`note${hidden ? ' hidden' : ''}`}>
      <header className="note-head">
        <Link href={`/board/member/${note.user_id}`}><Avatar name={note.author.name} url={note.author.avatar} me={mine} /></Link>
        <div className="who">
          <span className="name">{note.author.name}</span>
          <span className="tiny mute">
            {ago(note.created_at, lang)}{edited ? ` · ${L(lang, 'edited', 'diubah')}` : ''}
            {!shared && <> · <span className="pill gray" style={{ padding: '1px 8px' }}>🔒 {L(lang, 'Only you', 'Hanya kamu')}</span></>}
            {shared && groupName && <> · {groupName}</>}
          </span>
        </div>
        <NoteMenu lang={lang} id={note.id} isAuthor={mine} isAdmin={isAdmin} hidden={hidden} inGroup={shared} />
      </header>

      {hidden && <p className="pill amber" style={{ alignSelf: 'flex-start' }}>{L(lang, 'Hidden by an admin — only you and admins can see this', 'Disembunyikan admin — hanya kamu dan admin yang bisa lihat')}</p>}

      {note.read_date && (
        <p className="note-reading">
          <span className="tiny mute">{formatDay(note.read_date, lang, { day: 'numeric', month: 'short' })}</span>
          {note.refs.length ? note.refs.map((r) => <span key={r} className="ref-chip">{r}</span>) : null}
        </p>
      )}

      {full
        ? <p className="note-body">{note.body}</p>
        : <Link href={`/notes/${note.id}`} className="note-body clamp">{note.body}</Link>}

      {shared && (
        <footer className="note-foot">
          <AmenButton lang={lang} id={note.id} count={note.amens} mine={note.myAmen} disabled={hidden} />
          {!full && (
            <Link href={`/notes/${note.id}`} className="react">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
              {note.comments ? note.comments : L(lang, 'Comment', 'Komentar')}
            </Link>
          )}
        </footer>
      )}
    </article>
  );
}
