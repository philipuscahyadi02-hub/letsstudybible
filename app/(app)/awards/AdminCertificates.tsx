'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { t, type Lang } from '@/lib/i18n';
import { feedback } from '@/lib/feedback';
import { useToast } from '@/components/Toaster';

type Cert = { id: string; user_id: string; name: string; tier: string; days_read: number; chapters_read: number; status: string; override_reason: string | null };

export default function AdminCertificates({ lang, groupId, month, months, monthLabels, drafts, isCurrentMonth }: {
  lang: Lang; groupId: string; month: string; months: string[]; monthLabels: Record<string, string>; drafts: Cert[]; isCurrentMonth: boolean;
}) {
  const d = t(lang);
  const id = lang === 'id';
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState('');
  const toast = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const [tier, setTier] = useState('great');
  const [reason, setReason] = useState('');
  const draftCount = drafts.filter((c) => c.status === 'draft').length;
  const sorted = [...drafts].sort((a, b) => b.days_read - a.days_read);

  const call = (fn: string, args: Record<string, unknown>, done: string) =>
    start(async () => {
      setMsg('');
      const { error } = await createClient().rpc(fn, args);
      setMsg(error ? d.errorGeneric : done);
      if (error) { feedback('error'); toast({ text: d.errorGeneric, tone: 'error' }); }
      else { const big = fn === 'publish_certificates'; feedback(big ? 'celebrate' : 'save'); toast({ text: done, tone: big ? 'celebrate' : 'ok' }); }
      router.refresh();
    });

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, borderColor: 'var(--amber)' }}>
      <div>
        <p className="pill amber" style={{ marginBottom: 6 }}>Admin</p>
        <h2 style={{ fontSize: 17 }}>{id ? 'Kelola sertifikat' : 'Manage certificates'}</h2>
      </div>

      <div className="chips">
        {months.map((m) => (
          <button key={m} type="button" className="chip" aria-pressed={m === month} onClick={() => router.push(`/awards?m=${m}`)}>{monthLabels[m]}</button>
        ))}
      </div>
      {isCurrentMonth && <p className="tiny mute">{id ? 'Bulan ini belum selesai, ini hanya pratinjau. Terbitkan setelah tanggal 3 bulan depan.' : "This month isn't over yet, so this is only a preview. Publish after the 3rd of next month."}</p>}

      <button type="button" className="btn-ghost" style={{ minHeight: 48 }} disabled={pending}
        onClick={() => call('generate_certificates', { gid: groupId, m: month }, id ? 'Draf diperbarui' : 'Drafts updated')}>
        {id ? 'Hitung ulang draf' : 'Generate / refresh drafts'}
      </button>

      {sorted.length === 0 ? (
        <p className="small mute">{id ? 'Belum ada yang memenuhi syarat untuk bulan ini.' : 'Nobody qualifies for this month yet.'}</p>
      ) : (
        <div className="people">
          {sorted.map((c) => (
            <div key={c.id} className="person" style={{ flexWrap: 'wrap' }}>
              <span className="who">
                <span className="name">{c.name}</span>
                <span className="tiny mute">{d.nDays(c.days_read)} · {c.chapters_read} {d.chaptersWord}{c.override_reason ? ` · ${id ? 'diubah' : 'changed'}: ${c.override_reason}` : ''}</span>
              </span>
              <span className="pill amber">{d.tiers[c.tier as keyof typeof d.tiers]}</span>
              <span className={`pill ${c.status === 'published' ? 'green' : 'gray'}`}>{c.status === 'published' ? (id ? 'Terbit' : 'Published') : (id ? 'Draf' : 'Draft')}</span>
              {c.status === 'draft' && editing !== c.id && (
                <button type="button" className="btn-text" style={{ minHeight: 32 }} onClick={() => { setEditing(c.id); setTier(c.tier); setReason(''); }}>{id ? 'Ubah' : 'Change'}</button>
              )}
              {editing === c.id && (
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8 }}>
                  <div className="seg">
                    {(['good_job', 'great', 'excellent'] as const).map((x) => (
                      <button key={x} type="button" aria-pressed={tier === x} onClick={() => setTier(x)}>{d.tiers[x]}</button>
                    ))}
                  </div>
                  <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={id ? 'Alasan (wajib)' : 'Reason (required)'} />
                  <div className="row">
                    <button type="button" className="btn" style={{ minHeight: 44 }} disabled={pending || !reason.trim()}
                      onClick={() => { call('override_certificate', { cert: c.id, new_tier: tier, reason }, id ? 'Tersimpan' : 'Saved'); setEditing(null); }}>{d.save.split(' ')[0]}</button>
                    <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>{id ? 'Batal' : 'Cancel'}</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {draftCount > 0 && !isCurrentMonth && (
        <button type="button" className="btn" disabled={pending}
          onClick={() => call('publish_certificates', { gid: groupId, m: month }, id ? 'Sertifikat diterbitkan 🎉' : 'Certificates published 🎉')}>
          {id ? `Terbitkan ${draftCount} sertifikat` : `Publish ${draftCount} certificate${draftCount === 1 ? '' : 's'}`}
        </button>
      )}
      {msg && <p className="small" role="status" style={{ fontWeight: 600 }}>{msg}</p>}
    </section>
  );
}
