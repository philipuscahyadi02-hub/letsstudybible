'use client';

import { useActionState } from 'react';
import { createGroup, joinGroup } from '@/app/actions';
import { t, type Lang } from '@/lib/i18n';

export default function GroupForms({ lang, defaultCode }: { lang: Lang; defaultCode?: string }) {
  const d = t(lang);
  const [createState, createAction, creating] = useActionState(createGroup, null);
  const [joinState, joinAction, joining] = useActionState(joinGroup, null);
  return (
    <>
      <form action={joinAction} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={{ fontSize: 17 }}>{d.joinGroup}</h2>
        <label className="lbl" htmlFor="code" style={{ marginBottom: 0 }}>{d.inviteCode}</label>
        <input id="code" name="code" className="field" defaultValue={defaultCode} placeholder="ABC123" autoCapitalize="characters" autoComplete="off" maxLength={12} style={{ letterSpacing: '0.12em', textTransform: 'uppercase' }} />
        {joinState?.error && <p className="error">{lang === 'id' ? 'Kode tidak valid atau grup penuh.' : 'Invalid code or the group is full.'}</p>}
        <button className="btn" disabled={joining}>{joining ? '…' : d.join}</button>
      </form>
      <p className="mute small" style={{ textAlign: 'center' }}>{d.or}</p>
      <form action={createAction} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={{ fontSize: 17 }}>{d.createGroup}</h2>
        <label className="lbl" htmlFor="gname" style={{ marginBottom: 0 }}>{d.groupName}</label>
        <input id="gname" name="name" className="field" placeholder={d.groupNamePh} maxLength={60} required />
        {createState?.error && <p className="error">{d.errorGeneric}</p>}
        <button className="btn-ghost" style={{ minHeight: 50 }} disabled={creating}>{creating ? '…' : d.create}</button>
      </form>
    </>
  );
}
