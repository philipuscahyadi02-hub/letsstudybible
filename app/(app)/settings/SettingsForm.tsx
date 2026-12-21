'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateProfile, setTheme, signOut, setFlow } from '@/app/actions';
import { soundOn, setSoundOn, feedback } from '@/lib/feedback';
import { useToast } from '@/components/Toaster';
import { t, type Lang } from '@/lib/i18n';

export default function SettingsForm({ lang, name, version, theme, email, flow }: {
  lang: Lang; name: string; version: 'TB' | 'KJV'; theme: 'system' | 'light' | 'dark'; email: string; flow: 'classic' | 'a' | 'b';
}) {
  const L = (en: string, id: string) => (lang === 'id' ? id : en);
  const toast = useToast();
  const ok = () => { feedback('tap'); toast({ text: L('Saved', 'Tersimpan') }); };
  const [sound, setSound] = useState(true);
  useEffect(() => setSound(soundOn()), []);
  const d = t(lang);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [displayName, setDisplayName] = useState(name);
  const [savedName, setSavedName] = useState(false);
  const save = (patch: Parameters<typeof updateProfile>[0]) => start(async () => { await updateProfile(patch); ok(); router.refresh(); });

  return (
    <>
      <section>
        <label className="lbl" htmlFor="dname">{d.displayName}</label>
        <form className="row" onSubmit={(e) => { e.preventDefault(); start(async () => { await updateProfile({ display_name: displayName.trim().slice(0, 60) }); setSavedName(true); ok(); router.refresh(); }); }}>
          <input id="dname" className="field" value={displayName} maxLength={60} onChange={(e) => { setDisplayName(e.target.value); setSavedName(false); }} />
          <button className="btn-ghost" style={{ minHeight: 48 }} disabled={pending || !displayName.trim()}>{savedName ? '✓' : (lang === 'id' ? 'Simpan' : 'Save')}</button>
        </form>
      </section>

      <section>
        <p className="lbl">{d.appLanguage}</p>
        <div className="seg" role="group" aria-label={d.appLanguage}>
          <button type="button" aria-pressed={lang === 'en'} disabled={pending} onClick={() => save({ app_language: 'en' })}>English</button>
          <button type="button" aria-pressed={lang === 'id'} disabled={pending} onClick={() => save({ app_language: 'id' })}>Bahasa Indonesia</button>
        </div>
      </section>

      <section>
        <p className="lbl">{d.bibleVersion}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {([['TB', 'TB · Terjemahan Baru', 'Kejadian 1 · Mazmur 23 · Yohanes 3'], ['KJV', 'KJV · King James Version', 'Genesis 1 · Psalms 23 · John 3']] as const).map(([k, title, sample]) => (
            <button key={k} type="button" aria-pressed={version === k} disabled={pending} onClick={() => save({ bible_version: k })}
              className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', padding: '12px 14px', border: version === k ? '2px solid var(--accent)' : '1px solid var(--line)' }}>
              <span aria-hidden="true" style={{ width: 20, height: 20, borderRadius: 10, flex: 'none', border: version === k ? '6px solid var(--accent)' : '2px solid var(--line)' }} />
              <span><b style={{ display: 'block' }}>{title}</b><span className="small mute">{sample}</span></span>
            </button>
          ))}
        </div>
        <p className="tiny mute" style={{ marginTop: 8 }}>{d.bibleNote}</p>
      </section>

      <section>
        <p className="lbl">{d.appearance}</p>
        <div className="seg" role="group" aria-label={d.appearance}>
          {(['system', 'light', 'dark'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={theme === k} disabled={pending} onClick={() => start(async () => { await setTheme(k); ok(); router.refresh(); })}>{d[k]}</button>
          ))}
        </div>
      </section>

      <section>
        <label className="switch-row card" style={{ padding: '12px 14px' }}>
          <span>
            <b style={{ display: 'block' }}>{L('Sounds', 'Suara')}</b>
            <span className="small mute">{L('Soft sounds when you log, say Amen or reach a milestone.', 'Suara lembut saat mencatat, memberi Amin, atau mencapai target.')}</span>
          </span>
          <input type="checkbox" role="switch" className="switch" checked={sound}
            onChange={(e) => { setSound(e.target.checked); setSoundOn(e.target.checked); if (e.target.checked) feedback('pop'); }} />
        </label>
      </section>

      <section>
        <p className="lbl">{L('Design (beta)', 'Desain (beta)')}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {([
            ['classic', 'Classic', L('The current design.', 'Desain saat ini.')],
            ['a', L('A · Continue', 'A · Lanjut'), L('Today first: one tap logs your next chapter.', 'Mulai dari hari ini: satu ketuk mencatat pasal berikutnya.')],
            ['b', L('B · Bible map', 'B · Peta Alkitab'), L('Book first: tap chapters on a map of what you’ve read.', 'Mulai dari kitab: ketuk pasal di peta bacaanmu.')],
          ] as const).map(([k, title, sub]) => (
            <button key={k} type="button" aria-pressed={flow === k} disabled={pending} onClick={() => start(async () => { await setFlow(k); feedback('save'); toast({ text: L('Design switched — open Today to see it', 'Desain diganti — buka Hari ini untuk melihatnya') }); router.refresh(); })}
              className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', padding: '12px 14px', border: flow === k ? '2px solid var(--accent)' : '1px solid var(--line)' }}>
              <span aria-hidden="true" style={{ width: 20, height: 20, borderRadius: 10, flex: 'none', border: flow === k ? '6px solid var(--accent)' : '2px solid var(--line)' }} />
              <span><b style={{ display: 'block' }}>{title}</b><span className="small mute">{sub}</span></span>
            </button>
          ))}
        </div>
        <p className="tiny mute" style={{ marginTop: 8 }}>{L('Same account and readings in every design. Switch any time.', 'Akun dan bacaan sama di semua desain. Bisa ganti kapan saja.')}</p>
      </section>

      <section className="card">
        <p className="small mute">{d.signedInAs}</p>
        <p style={{ fontWeight: 600, wordBreak: 'break-all' }}>{email}</p>
        <form action={signOut}><button className="btn-text btn-danger">{d.signOut}</button></form>
      </section>
    </>
  );
}
