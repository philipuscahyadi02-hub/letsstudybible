'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { saveReadings, removeReadings, celebrationFor, type Passage } from '@/lib/reading';
import { feedback } from '@/lib/feedback';
import { useToast } from '@/components/Toaster';
import type { MyStats } from '@/lib/today';
import type { Lang } from '@/lib/i18n';

const tierName = (t: string) => ({ good_job: 'Good Job', great: 'Great', excellent: 'Excellent' } as Record<string, string>)[t] ?? t;

// Flow A's heart: "Continue: Roma 4" → one tap logs it, with sound, a check and Undo.
export default function ContinueCard({ lang, today, book, bookName, ch, maxCh, stats, todayRefs }: {
  lang: Lang; today: string; book: string; bookName: string; ch: number; maxCh: number; stats: MyStats; todayRefs: string[];
}) {
  const L = (en: string, id: string) => (lang === 'id' ? id : en);
  const router = useRouter();
  const toast = useToast();
  const [n, setN] = useState(1);
  const [busy, setBusy] = useState(false);
  const [just, setJust] = useState<string | null>(null);
  const to = Math.min(ch + n - 1, maxCh);
  const label = `${bookName} ${ch === to ? ch : `${ch}–${to}`}`;

  const log = async () => {
    setBusy(true);
    const p: Passage = { book, from: ch, to };
    const res = await saveReadings(createClient(), today, [p]);
    setBusy(false);
    if (res.error) { feedback('error'); toast({ text: L('Couldn’t save. Check your connection and try again.', 'Gagal menyimpan. Cek koneksi lalu coba lagi.'), tone: 'error' }); return; }
    const cheer = celebrationFor({ streakBefore: stats.streak, loggedTodayBefore: stats.loggedToday, monthBefore: stats.month, tiers: stats.tiers });
    feedback(cheer ? 'celebrate' : 'save');
    setJust(label);
    setN(1);
    toast({
      text: cheer?.kind === 'tier' ? L(`You reached ${tierName(cheer.tier)} this month!`, `Kamu mencapai ${tierName(cheer.tier)} bulan ini!`)
        : cheer?.kind === 'streak' ? L(`${cheer.streak}-day streak! Keep going`, `Streak ${cheer.streak} hari! Lanjutkan`)
        : L(`Logged ${label}`, `Tercatat ${label}`),
      tone: cheer ? 'celebrate' : 'ok',
      undoLabel: L('Undo', 'Batal'),
      onUndo: async () => { await removeReadings(createClient(), res.ids); setJust(null); router.refresh(); },
    });
    router.refresh();
  };

  const done = stats.loggedToday || just;
  const refs = just && !todayRefs.length ? [just] : todayRefs;

  if (!done) {
    return (
      <section className="continue">
        <p className="continue-kicker">{L('Continue reading', 'Lanjut membaca')}</p>
        <p className="continue-title">{label}</p>
        <div className="continue-step" role="group" aria-label={L('How many chapters', 'Berapa pasal')}>
          <button type="button" aria-label={L('One chapter fewer', 'Kurangi satu pasal')} disabled={n <= 1} onClick={() => { setN(n - 1); feedback('tap'); }}>−</button>
          <span>{n === 1 ? L('1 chapter', '1 pasal') : L(`${to - ch + 1} chapters`, `${to - ch + 1} pasal`)}</span>
          <button type="button" aria-label={L('One chapter more', 'Tambah satu pasal')} disabled={to >= maxCh} onClick={() => { setN(n + 1); feedback('tap'); }}>+</button>
        </div>
        <button type="button" className="continue-go" onClick={log} disabled={busy}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          {busy ? L('Saving…', 'Menyimpan…') : L('I read it', 'Sudah kubaca')}
        </button>
        <Link href="/log" className="continue-other">{L('I read something else', 'Aku baca yang lain')}</Link>
      </section>
    );
  }

  return (
    <section className="status done">
      <div className="row" style={{ gap: 12 }}>
        <span className={`status-icon${just ? ' pop-in' : ''}`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path className={just ? 'draw' : ''} d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>
        <div style={{ flex: 1 }}>
          <p className="status-title">{L('Done for today', 'Selesai hari ini')}</p>
          <p className="status-body">{refs.join(' · ')}</p>
        </div>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {ch <= maxCh && (
          <button type="button" className="status-more" onClick={log} disabled={busy}>
            + {L(`Also read ${bookName} ${ch}`, `Baca juga ${bookName} ${ch}`)}
          </button>
        )}
        <Link href="/log" className="status-more ghost">{L('Other', 'Lainnya')}</Link>
        <Link href={`/log?date=${today}`} className="status-more ghost">{L('Edit', 'Ubah')}</Link>
      </div>
    </section>
  );
}
