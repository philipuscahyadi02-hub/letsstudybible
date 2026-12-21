'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/Toaster';
import { addComment, deleteComment, deleteNote, setHidden, toggleAmen } from '@/app/notes-actions';
import type { Lang } from '@/lib/i18n';
import { feedback } from '@/lib/feedback';

const L = (lang: Lang, en: string, id: string) => (lang === 'id' ? id : en);

export function AmenButton({ lang, id, count, mine, disabled }: { lang: Lang; id: string; count: number; mine: boolean; disabled?: boolean }) {
  const [state, setState] = useState({ count, mine });
  const [, start] = useTransition();
  useEffect(() => setState({ count, mine }), [count, mine]);
  const click = () => {
    const on = !state.mine;
    feedback(on ? 'pop' : 'tap');
    setState((s) => ({ mine: on, count: s.count + (on ? 1 : -1) }));
    start(async () => {
      const r = await toggleAmen(id, on);
      if (r?.error) setState({ count, mine });
    });
  };
  return (
    <button type="button" className={`react${state.mine ? ' on' : ''}`} aria-pressed={state.mine} onClick={click} disabled={disabled}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill={state.mine ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" />
      </svg>
      Amen{state.count > 0 ? ` · ${state.count}` : ''}
    </button>
  );
}

// ⋯ menu on a note: edit/delete for the author, hide/unhide for group admins.
export function NoteMenu({ lang, id, isAuthor, isAdmin, hidden, inGroup }: { lang: Lang; id: string; isAuthor: boolean; isAdmin: boolean; hidden: boolean; inGroup: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  if (!isAuthor && !(isAdmin && inGroup)) return null;
  return (
    <>
      <button type="button" className="icon-btn ghost" aria-label={L(lang, 'More', 'Lainnya')} onClick={() => setOpen(true)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
      </button>
      {open && (
        <div className="overlay" onClick={() => { setOpen(false); setConfirm(false); }}>
          <div className="bottom-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            {!confirm ? (
              <div className="sheet-list">
                {isAuthor && <Link href={`/notes/${id}/edit`}>{L(lang, 'Edit note', 'Ubah catatan')}</Link>}
                {isAdmin && inGroup && (
                  <button type="button" disabled={pending} onClick={() => start(async () => {
                    const r = await setHidden('reflection', id, !hidden, id); setOpen(false);
                    if (r?.error) { feedback('error'); toast({ text: L(lang, 'Couldn’t change it. Try again.', 'Gagal mengubah. Coba lagi.'), tone: 'error' }); return; }
                    feedback('tap'); toast({ text: hidden ? L(lang, 'Note visible to the group again', 'Catatan tampil lagi di grup') : L(lang, 'Note hidden from the group', 'Catatan disembunyikan dari grup') });
                    router.refresh();
                  })}>
                    {hidden ? L(lang, 'Unhide from group', 'Tampilkan lagi di grup') : L(lang, 'Hide from group', 'Sembunyikan dari grup')}
                  </button>
                )}
                {isAuthor && <button type="button" className="btn-danger" onClick={() => setConfirm(true)}>{L(lang, 'Delete note', 'Hapus catatan')}</button>}
                <button type="button" className="mute" onClick={() => setOpen(false)}>{L(lang, 'Cancel', 'Batal')}</button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <p style={{ fontWeight: 700, fontSize: 17 }}>{L(lang, 'Delete this note?', 'Hapus catatan ini?')}</p>
                <p className="mute small">{L(lang, 'Its Amens and comments will be deleted too. This can’t be undone.', 'Amin dan komentarnya ikut terhapus. Tidak bisa dibatalkan.')}</p>
                <button type="button" className="btn" style={{ background: 'var(--danger)', color: '#fff' }} disabled={pending}
                  onClick={() => start(async () => { await deleteNote(id); })}>{pending ? '…' : L(lang, 'Delete', 'Hapus')}</button>
                <button type="button" className="btn-ghost" onClick={() => setConfirm(false)}>{L(lang, 'Keep it', 'Batal')}</button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function CommentForm({ lang, id }: { lang: Lang; id: string }) {
  const [state, action, pending] = useActionState(addComment, null as null | { error?: string; ok?: number });
  const ref = useRef<HTMLFormElement>(null);
  const toast = useToast();
  useEffect(() => {
    if (state?.ok) { ref.current?.reset(); feedback('pop'); toast({ text: L(lang, 'Comment sent', 'Komentar terkirim') }); }
    if (state?.error) feedback('error');
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form ref={ref} action={action} className="comment-form">
      <input type="hidden" name="reflection_id" value={id} />
      <textarea name="body" className="field" rows={2} maxLength={1000} required placeholder={L(lang, 'Write a comment…', 'Tulis komentar…')} aria-label={L(lang, 'Comment', 'Komentar')} />
      <button className="btn" style={{ minHeight: 46 }} disabled={pending}>{pending ? '…' : L(lang, 'Send', 'Kirim')}</button>
      {state?.error && <p className="error">{L(lang, 'Couldn’t send. Try again.', 'Gagal mengirim. Coba lagi.')}</p>}
    </form>
  );
}

export function CommentActions({ lang, commentId, noteId, isAuthor, isAdmin, hidden }: { lang: Lang; commentId: string; noteId: string; isAuthor: boolean; isAdmin: boolean; hidden: boolean }) {
  const [pending, start] = useTransition();
  const [ask, setAsk] = useState(false);
  const router = useRouter();
  const toast = useToast();
  if (!isAuthor && !isAdmin) return null;
  return (
    <span className="row" style={{ gap: 14 }}>
      {isAuthor && (ask ? (
        <>
          <button type="button" className="link-btn btn-danger" disabled={pending} onClick={() => start(async () => { await deleteComment(commentId, noteId); feedback('undo'); toast({ text: L(lang, 'Comment deleted', 'Komentar dihapus') }); router.refresh(); })}>{L(lang, 'Yes, delete', 'Ya, hapus')}</button>
          <button type="button" className="link-btn" onClick={() => setAsk(false)}>{L(lang, 'Cancel', 'Batal')}</button>
        </>
      ) : <button type="button" className="link-btn" onClick={() => setAsk(true)}>{L(lang, 'Delete', 'Hapus')}</button>)}
      {isAdmin && !isAuthor && (
        <button type="button" className="link-btn" disabled={pending} onClick={() => start(async () => { await setHidden('comment', commentId, !hidden, noteId); feedback('tap'); toast({ text: hidden ? L(lang, 'Comment visible again', 'Komentar tampil lagi') : L(lang, 'Comment hidden', 'Komentar disembunyikan') }); router.refresh(); })}>
          {hidden ? L(lang, 'Unhide', 'Tampilkan') : L(lang, 'Hide', 'Sembunyikan')}
        </button>
      )}
    </span>
  );
}
