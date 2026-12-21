'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { groupAction, setActiveGroup } from '@/app/actions';
import { t, type Lang } from '@/lib/i18n';
import { feedback } from '@/lib/feedback';
import { useToast } from '@/components/Toaster';

export function InviteBox({ lang, groupId, groupName, code, origin, canReset }: {
  lang: Lang; groupId: string; groupName: string; code: string; origin: string; canReset: boolean;
}) {
  const d = t(lang);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const [confirmReset, setConfirmReset] = useState(false);
  const toast = useToast();
  const link = `${origin}/join/${code}`;
  const message = lang === 'id'
    ? `Yuk baca Alkitab bareng di grup "${groupName}"! Gabung lewat link ini: ${link} (kode: ${code})`
    : `Join "${groupName}" on Let's Study Bible and read with us daily: ${link} (code: ${code})`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); feedback('pop'); toast({ text: lang === 'id' ? 'Link undangan tersalin' : 'Invite link copied' }); setTimeout(() => setCopied(false), 1800); } catch { feedback('error'); }
  };
  return (
    <section className="hero" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <div>
          <p className="small">{d.inviteCode}</p>
          <p style={{ fontSize: 32, fontWeight: 800, letterSpacing: '0.18em', lineHeight: 1.1 }}>{code}</p>
        </div>
        {canReset && !confirmReset && (
          <button type="button" className="hero-btn dim" style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }} onClick={() => setConfirmReset(true)}>{d.resetCode}</button>
        )}
      </div>
      {confirmReset && (
        <div style={{ background: 'var(--brand-2)', borderRadius: 14, padding: 12 }}>
          <p className="small" style={{ opacity: 1, marginBottom: 8 }}>{lang === 'id' ? 'Reset kode? Link lama akan berhenti berfungsi.' : 'Reset the code? Old links will stop working.'}</p>
          <div className="row">
            <button type="button" className="hero-btn amber" style={{ flex: 1 }} disabled={pending} onClick={() => start(async () => { await groupAction('reset', groupId); setConfirmReset(false); feedback('save'); toast({ text: lang === 'id' ? 'Kode baru dibuat. Link lama tidak berlaku.' : 'New code made. Old links no longer work.' }); })}>{d.resetCode}</button>
            <button type="button" className="hero-btn dim" style={{ flex: 1 }} onClick={() => setConfirmReset(false)}>{lang === 'id' ? 'Batal' : 'Cancel'}</button>
          </div>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        <a className="hero-btn amber" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">{d.shareWhatsapp}</a>
        <button type="button" className="hero-btn dim" onClick={copy}>{copied ? `✓ ${d.copied}` : d.copyLink}</button>
      </div>
      <p className="tiny" style={{ opacity: 0.7 }}>{d.inviteHint}</p>
    </section>
  );
}

export function MemberActions({ lang, groupId, userId, role, isOwner, name }: {
  lang: Lang; groupId: string; userId: string; role: 'co_admin' | 'member'; isOwner: boolean; name: string;
}) {
  const d = t(lang);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | 'remove' | 'owner'>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState('');
  const toast = useToast();
  const done = { remove: lang === 'id' ? `${name} dikeluarkan` : `${name} removed`, owner: lang === 'id' ? `${name} sekarang pemilik` : `${name} is now the owner`, co_admin: lang === 'id' ? `${name} sekarang co-admin` : `${name} is now a co-admin`, member: lang === 'id' ? `${name} sekarang anggota` : `${name} is now a member` };
  const run = (kind: 'remove' | 'role' | 'owner', newRole?: string) =>
    start(async () => {
      const r = await groupAction(kind, groupId, userId, newRole);
      if (r && 'error' in r && r.error) { setErr(d.errorGeneric); feedback('error'); }
      else { setOpen(false); setConfirm(null); feedback(kind === 'remove' ? 'undo' : 'save'); toast({ text: kind === 'role' ? done[newRole as 'co_admin' | 'member'] : done[kind] }); }
    });
  return (
    <>
      <button type="button" className="icon-btn" style={{ width: 36, height: 36, border: 0, background: 'var(--track)' }} aria-label={`${name}: actions`} onClick={() => setOpen(true)}>⋯</button>
      {open && (
        <div className="sheet" role="dialog" aria-modal="true" aria-label={name} style={{ background: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }} onClick={() => setOpen(false)}>
          <div className="sheet-in" style={{ background: 'var(--surface)', borderRadius: '22px 22px 0 0', padding: '18px 18px calc(18px + env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 8 }} onClick={(e) => e.stopPropagation()}>
            <p style={{ fontWeight: 800, fontSize: 18, marginBottom: 4 }}>{name}</p>
            {confirm ? (
              <>
                <p className="small mute">{confirm === 'remove' ? d.confirmRemove : d.confirmOwner}</p>
                <button className="btn" style={confirm === 'remove' ? { background: 'var(--danger)' } : undefined} disabled={pending} onClick={() => run(confirm)}>{confirm === 'remove' ? d.removeMember : d.makeOwner}</button>
                <button className="btn-ghost" onClick={() => setConfirm(null)}>{lang === 'id' ? 'Batal' : 'Cancel'}</button>
              </>
            ) : (
              <>
                {isOwner && role === 'member' && <button className="btn-ghost" style={{ minHeight: 50 }} disabled={pending} onClick={() => run('role', 'co_admin')}>{d.makeCoAdmin}</button>}
                {isOwner && role === 'co_admin' && <button className="btn-ghost" style={{ minHeight: 50 }} disabled={pending} onClick={() => run('role', 'member')}>{d.makeMember}</button>}
                {isOwner && <button className="btn-ghost" style={{ minHeight: 50 }} onClick={() => setConfirm('owner')}>{d.makeOwner}</button>}
                <button className="btn-ghost btn-danger" style={{ minHeight: 50 }} onClick={() => setConfirm('remove')}>{d.removeMember}</button>
                <button className="btn-text" style={{ color: 'var(--mute)' }} onClick={() => setOpen(false)}>{d.close}</button>
              </>
            )}
            {err && <p className="error">{err}</p>}
          </div>
        </div>
      )}
    </>
  );
}

export function LeaveButton({ lang, groupId }: { lang: Lang; groupId: string }) {
  const d = t(lang);
  const [pending, start] = useTransition();
  const [sure, setSure] = useState(false);
  if (!sure) return <button type="button" className="btn-text btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setSure(true)}>{d.leaveGroup}</button>;
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <p className="small">{d.confirmLeave}</p>
      <div className="row">
        <button className="btn" style={{ background: 'var(--danger)', minHeight: 46 }} disabled={pending} onClick={() => start(async () => { await groupAction('leave', groupId); })}>{d.leaveGroup}</button>
        <button className="btn-ghost" style={{ minHeight: 46 }} onClick={() => setSure(false)}>{lang === 'id' ? 'Batal' : 'Cancel'}</button>
      </div>
    </div>
  );
}

export function SwitchButton({ groupId, label }: { groupId: string; label: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn-ghost" style={{ minHeight: 36 }} disabled={pending}
      onClick={() => start(async () => { await setActiveGroup(groupId); feedback('tap'); toast({ text: '✓' + ' ' + label }); router.push('/board'); router.refresh(); })}>{label}</button>
  );
}
