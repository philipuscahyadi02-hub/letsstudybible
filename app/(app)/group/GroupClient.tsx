'use client';

import { useState, useTransition } from 'react';
import { groupAction } from '@/app/actions';
import { t, type Lang } from '@/lib/i18n';

export function InviteBox({ lang, groupId, groupName, code, origin, canReset }: {
  lang: Lang; groupId: string; groupName: string; code: string; origin: string; canReset: boolean;
}) {
  const d = t(lang);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const link = `${origin}/join/${code}`;
  const message = lang === 'id'
    ? `Yuk baca Alkitab bareng di grup "${groupName}"! Gabung lewat link ini: ${link} (kode: ${code})`
    : `Join "${groupName}" on Let's Study Bible and read with us daily: ${link} (code: ${code})`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ fontSize: 16 }}>{d.invite}</h2>
      <div className="between" style={{ alignItems: 'center' }}>
        <span className="stat" style={{ letterSpacing: '0.14em' }}>{code}</span>
        {canReset && (
          <button type="button" className="btn-text" disabled={pending}
            onClick={() => { if (confirm(lang === 'id' ? 'Reset kode? Link lama tidak akan berlaku.' : 'Reset the code? Old links will stop working.')) start(async () => { await groupAction('reset', groupId); }); }}>
            {d.resetCode}
          </button>
        )}
      </div>
      <p className="small mute" style={{ wordBreak: 'break-all' }}>{link}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        <a className="btn" style={{ minHeight: 48, fontSize: 15 }} href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">{d.shareWhatsapp}</a>
        <button type="button" className="btn-ghost" style={{ minHeight: 48 }} onClick={copy}>{copied ? d.copied : d.copyLink}</button>
      </div>
      <p className="tiny mute">{d.inviteHint}</p>
    </section>
  );
}

export function MemberActions({ lang, groupId, userId, role, isOwner }: {
  lang: Lang; groupId: string; userId: string; role: 'co_admin' | 'member'; isOwner: boolean;
}) {
  const d = t(lang);
  const [pending, start] = useTransition();
  const [err, setErr] = useState('');
  const run = (kind: 'remove' | 'role' | 'owner', newRole?: string, ask?: string) => {
    if (ask && !confirm(ask)) return;
    start(async () => { const r = await groupAction(kind, groupId, userId, newRole); if (r && 'error' in r && r.error) setErr(d.errorGeneric); });
  };
  return (
    <details style={{ position: 'relative' }}>
      <summary className="btn-ghost" style={{ minHeight: 36, padding: '0 10px', listStyle: 'none' }} aria-label="Member actions">⋯</summary>
      <div className="card" style={{ position: 'absolute', right: 0, top: 42, zIndex: 5, padding: 6, minWidth: 190, display: 'flex', flexDirection: 'column' }}>
        {isOwner && role === 'member' && <button className="btn-text" style={{ textAlign: 'left', padding: '0 8px' }} disabled={pending} onClick={() => run('role', 'co_admin')}>{d.makeCoAdmin}</button>}
        {isOwner && role === 'co_admin' && <button className="btn-text" style={{ textAlign: 'left', padding: '0 8px' }} disabled={pending} onClick={() => run('role', 'member')}>{d.makeMember}</button>}
        {isOwner && <button className="btn-text" style={{ textAlign: 'left', padding: '0 8px' }} disabled={pending} onClick={() => run('owner', undefined, d.confirmOwner)}>{d.makeOwner}</button>}
        <button className="btn-text btn-danger" style={{ textAlign: 'left', padding: '0 8px' }} disabled={pending} onClick={() => run('remove', undefined, d.confirmRemove)}>{d.removeMember}</button>
        {err && <p className="error" style={{ padding: 8 }}>{err}</p>}
      </div>
    </details>
  );
}

export function LeaveButton({ lang, groupId }: { lang: Lang; groupId: string }) {
  const d = t(lang);
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn-text btn-danger" disabled={pending}
      onClick={() => { if (confirm(d.confirmLeave)) start(async () => { await groupAction('leave', groupId); }); }}>
      {d.leaveGroup}
    </button>
  );
}
