'use client';

import { useActionState, useState } from 'react';
import { saveNote } from '@/app/notes-actions';
import type { Lang } from '@/lib/i18n';

type Props = {
  lang: Lang;
  groups: { id: string; name: string }[];
  defaultGroup: string;
  days: { date: string; label: string; refs: string[] }[];
  initial?: { id: string; body: string; group_id: string | null; read_date: string | null; refs: string[]; dateLabel: string | null };
  share: boolean;
};

export default function NoteForm({ lang, groups, defaultGroup, days, initial, share: shareDefault }: Props) {
  const L = (en: string, id: string) => (lang === 'id' ? id : en);
  const [state, action, pending] = useActionState(saveNote, null as null | { error?: string });
  const [day, setDay] = useState(initial ? initial.read_date ?? '' : days[0]?.date ?? '');
  const [share, setShare] = useState(initial ? !!initial.group_id : shareDefault);
  const [gid, setGid] = useState(initial?.group_id ?? defaultGroup);
  const [len, setLen] = useState(initial?.body.length ?? 0);
  const refs = initial ? initial.refs : days.find((d) => d.date === day)?.refs ?? [];
  const gname = groups.find((g) => g.id === gid)?.name ?? '';

  return (
    <form action={action} className="log-page" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="read_date" value={day} />
      {share && <input type="hidden" name="share" value="on" />}
      <input type="hidden" name="group_id" value={gid} />

      {!initial ? (
        <section>
          <p className="lbl">{L('About the reading on', 'Tentang bacaan hari')}</p>
          <div className="seg">
            {days.map((d) => (
              <button key={d.date} type="button" aria-pressed={day === d.date} onClick={() => setDay(d.date)}>{d.label}</button>
            ))}
          </div>
        </section>
      ) : initial.dateLabel && <p className="eyebrow">{L('About the reading on', 'Tentang bacaan hari')} {initial.dateLabel}</p>}

      <div>
        {refs.length
          ? refs.map((r) => <span key={r} className="ref-chip">{r}</span>)
          : <p className="small mute">{L('No chapters logged that day. You can still write a note.', 'Belum ada pasal tercatat hari itu. Kamu tetap bisa menulis.')}</p>}
      </div>

      <div>
        <label className="lbl" htmlFor="body">{L('Your note', 'Catatanmu')}</label>
        <textarea id="body" name="body" className="field note-input" rows={8} maxLength={4000} required autoFocus={!initial}
          defaultValue={initial?.body}
          onChange={(e) => setLen(e.target.value.length)}
          placeholder={L('What stood out to you in this chapter? What will you do about it today?', 'Apa yang paling berkesan dari pasal ini? Apa yang mau kamu lakukan hari ini?')} />
        {len > 3600 && <p className="tiny mute" style={{ textAlign: 'right' }}>{len}/4000</p>}
      </div>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label className="switch-row">
          <span>
            <b>{L('Share with my group', 'Bagikan ke grup')}</b>
            <span className="small mute" style={{ display: 'block' }}>
              {share
                ? L(`Members of ${gname} can read it, say Amen and comment.`, `Anggota ${gname} bisa membaca, kasih Amin, dan berkomentar.`)
                : L('Off: only you can see this note.', 'Mati: hanya kamu yang bisa melihat catatan ini.')}
            </span>
          </span>
          <input type="checkbox" role="switch" className="switch" checked={share} onChange={(e) => setShare(e.target.checked)} />
        </label>
        {share && groups.length > 1 && (
          <select className="field" value={gid} onChange={(e) => setGid(e.target.value)} aria-label={L('Group', 'Grup')}>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        )}
      </section>

      {state?.error && <p className="error">{L('Couldn’t save. Try again.', 'Gagal menyimpan. Coba lagi.')}</p>}

      <div className="save-bar">
        <div className="save-bar-in">
          <button className="btn" disabled={pending}>
            {pending ? '…' : share ? L(`Share with ${gname}`, `Bagikan ke ${gname}`) : L('Save privately', 'Simpan pribadi')}
          </button>
        </div>
      </div>
    </form>
  );
}
