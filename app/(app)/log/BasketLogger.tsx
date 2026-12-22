'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { addDays, formatDay } from '@/lib/dates';
import type { Shelf } from '@/lib/reading';
import { toPassages, passageLabel, chapterCount, saveReadings, removeReadings, celebrationFor, bookLabel, type Passage } from '@/lib/reading';
import { feedback } from '@/lib/feedback';
import { useToast } from '@/components/Toaster';
import BookSheet from '@/components/BookSheet';
import type { Book } from '@/lib/context';
import type { MyStats } from '@/lib/today';
import type { Lang } from '@/lib/i18n';

export type Existing = { id: string; book_code: string; chapter_from: number; chapter_to: number; verse_from: number | null; verse_to: number | null };

// Logger (Flow A and B): tap chapters on and off, every pick collects in a basket.
export default function BasketLogger({ books, lang, version, today, recent, shelf, startBook, logged, editDate, existing, stats }: {
  books: Book[]; lang: Lang; version: 'TB' | 'KJV'; today: string; recent: string[]; startBook: string; logged: Record<string, Record<string, number[]>>; shelf?: Shelf;
  editDate: string | null; existing: Existing[]; stats: MyStats;
}) {
  const L = (en: string, id: string) => (lang === 'id' ? id : en);
  const router = useRouter();
  const toast = useToast();
  const byCode = useMemo(() => new Map(books.map((b) => [b.code, b])), [books]);
  const editing = !!editDate && existing.length > 0;
  const dates = [today, addDays(today, -1), addDays(today, -2)];

  const initial = () => {
    const sel = new Map<string, Set<number>>();
    const part: Passage[] = [];
    for (const e of existing) {
      if (e.verse_from) { part.push({ book: e.book_code, from: e.chapter_from, to: e.chapter_from, vFrom: e.verse_from, vTo: e.verse_to }); continue; }
      const set = sel.get(e.book_code) ?? new Set<number>();
      for (let c = e.chapter_from; c <= e.chapter_to; c++) set.add(c);
      sel.set(e.book_code, set);
    }
    return { sel, part };
  };
  const init = useMemo(initial, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [day, setDay] = useState(editDate ? Math.max(0, dates.indexOf(editDate)) : 0);
  const [book, setBook] = useState(existing[0]?.book_code ?? startBook);
  const [sel, setSel] = useState(init.sel);
  const [partial, setPartial] = useState<Passage[]>(init.part);
  const [picking, setPicking] = useState(false);
  const [partOpen, setPartOpen] = useState(false);
  const [pCh, setPCh] = useState(1);
  const [vFrom, setVFrom] = useState('');
  const [vTo, setVTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const b = byCode.get(book);
  const max = b?.chapter_count ?? 1;
  const picked = sel.get(book) ?? new Set<number>();
  const already = new Set(editing ? [] : logged[dates[day]]?.[book] ?? []);
  const passages = toPassages(sel, partial, byCode);
  const total = chapterCount(passages);
  // Quick picks: the open book, books already picked here, then books in progress (finished ones never show).
  const quick = [...new Set([book, ...sel.keys(), ...partial.map((p) => p.book), ...recent])].slice(0, 6);

  const toggle = (n: number) => {
    feedback('tap');
    setSel((prev) => {
      const next = new Map(prev);
      const set = new Set(next.get(book) ?? []);
      if (set.has(n)) set.delete(n); else set.add(n);
      if (set.size) next.set(book, set); else next.delete(book);
      return next;
    });
  };

  const removePassage = (p: Passage) => {
    feedback('tap');
    if (p.vFrom) { setPartial((ps) => ps.filter((x) => x !== p)); return; }
    setSel((prev) => {
      const next = new Map(prev);
      const set = new Set(next.get(p.book) ?? []);
      for (let c = p.from; c <= p.to; c++) set.delete(c);
      if (set.size) next.set(p.book, set); else next.delete(p.book);
      return next;
    });
  };

  const addPartial = () => {
    const f = Number(vFrom);
    if (!f) return;
    const t = Number(vTo) || null;
    setPartial((ps) => [...ps, { book, from: pCh, to: pCh, vFrom: f, vTo: t && t > f ? t : null }]);
    setVFrom(''); setVTo(''); setPartOpen(false);
    feedback('pop');
  };

  const save = async () => {
    if (!passages.length) return;
    setBusy(true);
    const supabase = createClient();
    const date = dates[day];
    const res = await saveReadings(supabase, date, passages, editing ? existing.map((e) => e.id) : []);
    if (res.error) { feedback('error'); toast({ text: L('Couldn’t save. Check your connection and try again.', 'Gagal menyimpan. Cek koneksi lalu coba lagi.'), tone: 'error' }); setBusy(false); return; }
    const label = passages.map((p) => passageLabel(p, byCode, version)).join(', ');
    const cheer = !editing && date === today ? celebrationFor({ streakBefore: stats.streak, loggedTodayBefore: stats.loggedToday, monthBefore: stats.month, tiers: stats.tiers }) : null;
    feedback(cheer ? 'celebrate' : 'save');
    if (editing) toast({ text: L('Changes saved', 'Perubahan tersimpan') });
    else toast({
      text: cheer?.kind === 'tier' ? L(`${label} · You reached ${tierName(cheer.tier)} this month!`, `${label} · Kamu mencapai ${tierName(cheer.tier)} bulan ini!`)
        : cheer?.kind === 'streak' ? L(`${label} · ${cheer.streak}-day streak!`, `${label} · Streak ${cheer.streak} hari!`)
        : L(`Logged ${label}`, `Tercatat ${label}`),
      tone: cheer ? 'celebrate' : 'ok',
      undoLabel: L('Undo', 'Batal'),
      onUndo: async () => { await removeReadings(createClient(), res.ids); router.refresh(); },
    });
    router.push('/');
    router.refresh();
  };

  const deleteDay = async () => {
    setBusy(true);
    const { error } = await removeReadings(createClient(), existing.map((e) => e.id));
    if (error) { feedback('error'); setBusy(false); return; }
    feedback('undo');
    toast({ text: L('Day deleted', 'Bacaan hari itu dihapus') });
    router.push('/');
    router.refresh();
  };

  const dayLabels = [L('Today', 'Hari ini'), L('Yesterday', 'Kemarin'), formatDay(dates[2], lang, { weekday: 'short', day: 'numeric' })];

  return (
    <main className="page log-page" style={{ gap: 18, paddingBottom: 190 }}>
      <header className="row" style={{ marginLeft: -8 }}>
        <Link href="/" aria-label={L('Back', 'Kembali')} className="icon-btn" style={{ border: 0, background: 'transparent' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <h1 style={{ fontSize: 24 }}>{editing ? L('Edit reading', 'Ubah bacaan') : L('What did you read?', 'Baca apa hari ini?')}</h1>
      </header>

      {editing
        ? <p className="eyebrow" style={{ marginTop: -8 }}>{formatDay(dates[day], lang, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        : (
          <div className="seg" role="group" aria-label={L('Day', 'Hari')}>
            {dayLabels.map((label, i) => <button key={i} type="button" aria-pressed={day === i} onClick={() => setDay(i)}>{label}</button>)}
          </div>
        )}

      <section>
        <div className="book-strip" role="group" aria-label={L('Book', 'Kitab')}>
          {quick.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={c === book} onClick={() => { setBook(c); setPartOpen(false); }}>
              {bookLabel(byCode.get(c), version)}{sel.get(c)?.size ? <span className="chip-count">{sel.get(c)!.size}</span> : null}
            </button>
          ))}
          <button type="button" className="chip chip-more" onClick={() => setPicking(true)}>
            {L('All books', 'Semua kitab')}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
        </div>
      </section>

      <section>
        <div className="between" style={{ alignItems: 'baseline', marginBottom: 10 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>{bookLabel(b, version)}</h2>
          <span className="small mute">{picked.size ? L(`${picked.size} picked`, `${picked.size} dipilih`) : L('Tap every chapter you read', 'Ketuk setiap pasal yang kamu baca')}</span>
        </div>
        <div className="ch-grid">
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" className={picked.has(n) ? 'end pick' : already.has(n) ? 'in' : ''} aria-pressed={picked.has(n)}
              aria-label={already.has(n) && !picked.has(n) ? L(`${n}, already logged`, `${n}, sudah dicatat`) : undefined} onClick={() => toggle(n)}>{n}</button>
          ))}
        </div>
        {already.size > 0 && <p className="tiny mute" style={{ marginTop: 8 }}>{L('Light green = already logged that day.', 'Hijau muda = sudah dicatat hari itu.')}</p>}

        {!partOpen ? (
          <button type="button" className="btn-text" style={{ color: 'var(--mute)', fontWeight: 500, marginTop: 8 }} onClick={() => { setPartOpen(true); setPCh([...picked][0] ?? 1); }}>
            {L('Only part of a chapter?', 'Cuma sebagian pasal?')}
          </button>
        ) : (
          <div className="card" style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p className="small" style={{ fontWeight: 700 }}>{L('Part of a chapter', 'Sebagian pasal')}</p>
            <p className="tiny mute">{L('It still counts as a reading day — whole chapters are encouraged.', 'Tetap dihitung hari membaca — tapi yuk baca satu pasal penuh.')}</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 8 }}>
              <select className="field" value={pCh} onChange={(e) => setPCh(Number(e.target.value))} aria-label={L('Chapter', 'Pasal')}>
                {Array.from({ length: max }, (_, i) => <option key={i} value={i + 1}>{L('Ch.', 'Psl')} {i + 1}</option>)}
              </select>
              <input className="field" inputMode="numeric" placeholder={L('Verse', 'Ayat')} aria-label={L('From verse', 'Dari ayat')} value={vFrom} onChange={(e) => setVFrom(e.target.value.replace(/\D/g, ''))} />
              <input className="field" inputMode="numeric" placeholder={L('to', 'sampai')} aria-label={L('To verse', 'Sampai ayat')} value={vTo} onChange={(e) => setVTo(e.target.value.replace(/\D/g, ''))} />
            </div>
            <div className="row">
              <button type="button" className="btn-ghost" onClick={addPartial} disabled={!vFrom}>{L('Add', 'Tambah')}</button>
              <button type="button" className="btn-text" style={{ color: 'var(--mute)' }} onClick={() => setPartOpen(false)}>{L('Cancel', 'Batal')}</button>
            </div>
          </div>
        )}
      </section>

      {editing && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {confirmDelete ? (
            <>
              <p style={{ fontWeight: 700 }}>{L('Delete this day’s reading?', 'Hapus bacaan hari ini?')}</p>
              <p className="small mute">{L('The day will no longer count toward your streak and certificate.', 'Hari ini tidak lagi dihitung untuk streak dan sertifikat.')}</p>
              <div className="row">
                <button type="button" className="btn" style={{ background: 'var(--danger)', minHeight: 46 }} disabled={busy} onClick={deleteDay}>{L('Yes, delete', 'Ya, hapus')}</button>
                <button type="button" className="btn-ghost" style={{ minHeight: 46 }} onClick={() => setConfirmDelete(false)}>{L('Keep it', 'Batal')}</button>
              </div>
            </>
          ) : (
            <button type="button" className="btn-text btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmDelete(true)}>{L('Delete this day', 'Hapus hari ini')}</button>
          )}
        </section>
      )}

      <div className="save-bar basket">
        <div className="save-bar-in">
          {passages.length ? (
            <div className="basket-chips">
              {passages.map((p, i) => (
                <span key={i} className="basket-chip">
                  {passageLabel(p, byCode, version)}
                  <button type="button" aria-label={L(`Remove ${passageLabel(p, byCode, version)}`, `Hapus ${passageLabel(p, byCode, version)}`)} onClick={() => removePassage(p)}>×</button>
                </span>
              ))}
            </div>
          ) : <p className="small mute" style={{ marginBottom: 10 }}>{L('Your picks show up here.', 'Pilihanmu muncul di sini.')}</p>}
          <button className="btn" onClick={save} disabled={busy || !passages.length}>
            {busy ? L('Saving…', 'Menyimpan…')
              : !passages.length ? L('Pick a chapter', 'Pilih pasal')
              : editing ? L('Save changes', 'Simpan perubahan')
              : L(`Save · ${total} ${total === 1 ? 'chapter' : 'chapters'} · ${dayLabels[day]}`, `Simpan · ${total} pasal · ${dayLabels[day]}`)}
          </button>
        </div>
      </div>

      {picking && (
        <BookSheet books={books} version={version} lang={lang} current={book} recent={recent} shelf={shelf}
          onClose={() => setPicking(false)}
          onPick={(c) => { setBook(c); setPicking(false); setPartOpen(false); }} />
      )}
    </main>
  );
}

const tierName = (t: string) => ({ good_job: 'Good Job', great: 'Great', excellent: 'Excellent' } as Record<string, string>)[t] ?? t;
