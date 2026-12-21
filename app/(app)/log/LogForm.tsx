'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { t, type Lang } from '@/lib/i18n';
import { addDays, formatDay } from '@/lib/dates';
import type { Book } from '@/lib/context';
import { feedback } from '@/lib/feedback';

type Passage = { book: string; from: number; to: number; vFrom: string; vTo: string; showVerses: boolean };
export type Existing = { id: string; book_code: string; chapter_from: number; chapter_to: number; verse_from: number | null; verse_to: number | null };

export default function LogForm({ books, lang, version, today, last, editDate, existing }: {
  books: Book[]; lang: Lang; version: 'TB' | 'KJV'; today: string; last: { book_code: string; chapter_to: number } | null;
  editDate: string | null; existing: Existing[];
}) {
  const d = t(lang);
  const router = useRouter();
  const byCode = useMemo(() => new Map(books.map((b) => [b.code, b])), [books]);
  const name = (code: string) => { const b = byCode.get(code); return b ? (version === 'KJV' ? b.name_kjv : b.name_tb) : code; };

  // Start where the reader left off: the chapter after their last one.
  const start = (): Passage => {
    const fresh = (book: string, ch: number): Passage => ({ book, from: ch, to: ch, vFrom: '', vTo: '', showVerses: false });
    if (last) {
      const b = byCode.get(last.book_code);
      if (b && last.chapter_to < b.chapter_count) return fresh(b.code, last.chapter_to + 1);
      if (b) { const nb = books.find((x) => x.ord === b.ord + 1); if (nb) return fresh(nb.code, 1); }
    }
    return fresh('Gen', 1);
  };

  const editing = !!editDate && existing.length > 0;
  const initialDay = editDate ? [today, addDays(today, -1), addDays(today, -2)].indexOf(editDate) : 0;
  const fromExisting = (): Passage[] => existing.map((e) => ({
    book: e.book_code, from: e.chapter_from, to: e.chapter_to,
    vFrom: e.verse_from ? String(e.verse_from) : '', vTo: e.verse_to ? String(e.verse_to) : '', showVerses: !!e.verse_from,
  }));
  const [day, setDay] = useState(Math.max(0, initialDay));
  const [passages, setPassages] = useState<Passage[]>(editing ? fromExisting() : [start()]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [active, setActive] = useState(0);
  const [picking, setPicking] = useState(false);
  const [anchor, setAnchor] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const p = passages[active];
  const book = byCode.get(p.book);
  const max = book?.chapter_count ?? 1;
  const update = (patch: Partial<Passage>) => setPassages((ps) => ps.map((x, i) => (i === active ? { ...x, ...patch } : x)));

  // Tap once = single chapter; tap a second chapter = range between the two.
  const tapChapter = (n: number) => {
    if (anchor === null || n === anchor) { update({ from: n, to: n, vFrom: '', vTo: '' }); setAnchor(n); return; }
    update({ from: Math.min(anchor, n), to: Math.max(anchor, n), showVerses: false, vFrom: '', vTo: '' });
    setAnchor(null);
  };

  const refText = (x: Passage) =>
    x.showVerses && x.vFrom ? `${name(x.book)} ${x.from}:${x.vFrom}${x.vTo ? '–' + x.vTo : ''}` : `${name(x.book)} ${x.from === x.to ? x.from : `${x.from}–${x.to}`}`;
  const totalCh = passages.reduce((s, x) => s + (x.to - x.from + 1), 0);
  const dates = [today, addDays(today, -1), addDays(today, -2)];
  const dayLabels = [d.today, d.yesterday, d.twoDaysAgo];

  const save = async () => {
    setBusy(true); setError('');
    const supabase = createClient();
    const rows = passages.map((x) => {
      const v = x.showVerses && x.vFrom
        ? { verse_from: Number(x.vFrom), verse_to: x.vTo ? Number(x.vTo) : null, chapter_to: x.from }
        : { verse_from: null, verse_to: null, chapter_to: x.to };
      return { read_date: dates[day], book_code: x.book, chapter_from: x.from, ...v };
    });
    // Editing replaces that day's entries: insert the new ones first, then remove the old ones,
    // so nothing is lost if the insert fails.
    const { error: err } = await supabase.from('reading_entries').insert(rows);
    if (err) { feedback('error'); setError(d.errorGeneric); setBusy(false); return; }
    if (editing) {
      const { error: delErr } = await supabase.from('reading_entries').delete().in('id', existing.map((e) => e.id));
      if (delErr) { setError(d.errorGeneric); setBusy(false); return; }
    }
    feedback('save');
    router.push('/?saved=1');
    router.refresh();
  };

  const deleteDay = async () => {
    setBusy(true); setError('');
    const supabase = createClient();
    const { error: err } = await supabase.from('reading_entries').delete().in('id', existing.map((e) => e.id));
    if (err) { setError(d.errorGeneric); setBusy(false); return; }
    router.push('/');
    router.refresh();
  };

  return (
    <main className="page log-page" style={{ gap: 20 }}>
      <header className="row" style={{ marginLeft: -8 }}>
        <Link href="/" aria-label={d.back} className="icon-btn" style={{ border: 0, background: 'transparent' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <h1 style={{ fontSize: 24 }}>{editing ? (lang === 'id' ? 'Ubah bacaan' : 'Edit reading') : d.logChapters}</h1>
      </header>

      <section>
        <p className="lbl">{d.dayLabel}</p>
        <div className="chips">
          {editing ? (
            <span className="chip" aria-pressed="true" style={{ display: 'inline-flex', alignItems: 'center' }}>{formatDay(dates[day], lang)}</span>
          ) : dayLabels.map((label, i) => (
            <button key={label} type="button" className="chip" aria-pressed={day === i} onClick={() => setDay(i)}>{label}</button>
          ))}
        </div>
      </section>

      {passages.length > 1 && (
        <div className="chips">
          {passages.map((x, i) => (
            <button key={i} type="button" className="chip" aria-pressed={active === i} onClick={() => { setActive(i); setAnchor(null); }}>{refText(x)}</button>
          ))}
        </div>
      )}

      <section>
        <p className="lbl">{d.book}</p>
        <button type="button" className="book-btn" onClick={() => setPicking(true)}>
          <span><b>{name(p.book)}</b><br /><span className="small mute">{book?.chapter_count} {d.chaptersWord}</span></span>
          <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{d.changeBook}</span>
        </button>
      </section>

      <section>
        <div className="between" style={{ marginBottom: 8 }}>
          <p className="lbl" style={{ marginBottom: 0 }}>{d.chapters}</p>
          <p className="small" style={{ fontWeight: 600 }}>{p.from === p.to ? p.from : `${p.from}–${p.to}`}</p>
        </div>
        <p className="tiny mute" style={{ marginBottom: 10 }}>{d.tapRange}</p>
        <div className="ch-grid">
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
            const isEnd = n === p.from || n === p.to;
            const isIn = n > p.from && n < p.to;
            return (
              <button key={n} type="button" className={isEnd ? 'end' : isIn ? 'in' : ''} aria-pressed={isEnd || isIn} onClick={() => tapChapter(n)}>{n}</button>
            );
          })}
        </div>

        {p.from === p.to && (p.showVerses ? (
          <div style={{ marginTop: 14 }}>
            <p className="lbl">{d.verses} · {name(p.book)} {p.from}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              <input className="field" inputMode="numeric" aria-label={d.from} placeholder={d.from} value={p.vFrom} onChange={(e) => update({ vFrom: e.target.value.replace(/\D/g, '') })} />
              <input className="field" inputMode="numeric" aria-label={d.to} placeholder={d.to} value={p.vTo} onChange={(e) => update({ vTo: e.target.value.replace(/\D/g, '') })} />
            </div>
            <button type="button" className="btn-text" style={{ fontWeight: 500 }} onClick={() => update({ showVerses: false, vFrom: '', vTo: '' })}>{d.versesHint}</button>
          </div>
        ) : (
          <button type="button" className="btn-text" style={{ color: 'var(--mute)', fontWeight: 500, marginTop: 6 }} onClick={() => update({ showVerses: true })}>+ {d.verses}</button>
        ))}
      </section>

      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="btn-text" onClick={() => {
          setPassages((ps) => [...ps, { book: p.book, from: Math.min(p.to + 1, max), to: Math.min(p.to + 1, max), vFrom: '', vTo: '', showVerses: false }]);
          setActive(passages.length); setAnchor(null); setPicking(true);
        }}>{d.addAnother}</button>
        {passages.length > 1 && (
          <button type="button" className="btn-text btn-danger" onClick={() => { setPassages((ps) => ps.filter((_, i) => i !== active)); setActive(0); setAnchor(null); }}>{d.remove}</button>
        )}
      </div>

      {editing && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p style={{ fontWeight: 700 }}>{lang === 'id' ? 'Hapus bacaan hari ini?' : "Delete this day's reading?"}</p>
          <p className="small mute">{lang === 'id' ? 'Semua pasal di hari ini akan dihapus dan hari ini tidak dihitung lagi.' : 'All chapters for this day are removed and the day no longer counts.'}</p>
          {confirmDelete ? (
            <div className="row">
              <button type="button" className="btn" style={{ background: 'var(--danger)', minHeight: 46 }} disabled={busy} onClick={deleteDay}>{lang === 'id' ? 'Ya, hapus' : 'Yes, delete'}</button>
              <button type="button" className="btn-ghost" style={{ minHeight: 46 }} onClick={() => setConfirmDelete(false)}>{lang === 'id' ? 'Batal' : 'Cancel'}</button>
            </div>
          ) : (
            <button type="button" className="btn-ghost btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmDelete(true)}>{lang === 'id' ? 'Hapus hari ini' : 'Delete day'}</button>
          )}
        </section>
      )}

      <div className="save-bar">
        <div className="save-bar-in">
          <p className="small mute" style={{ marginBottom: 8 }}>
            {formatDay(dates[day], lang)} · <b style={{ color: 'var(--ink)' }}>{passages.map(refText).join(' · ')}</b> · {totalCh} {totalCh === 1 ? d.chapter : d.chaptersWord}
          </p>
          {error && <p className="error" style={{ marginBottom: 8 }}>{error}</p>}
          <button className="btn" onClick={save} disabled={busy}>{busy ? d.saving : editing ? (lang === 'id' ? 'Simpan perubahan' : 'Save changes') : d.save}</button>
        </div>
      </div>

      {picking && (
        <BookSheet books={books} version={version} lang={lang} current={p.book}
          onClose={() => setPicking(false)}
          onPick={(code) => { update({ book: code, from: 1, to: 1, vFrom: '', vTo: '', showVerses: false }); setAnchor(null); setPicking(false); }} />
      )}
    </main>
  );
}

function BookSheet({ books, version, lang, current, onPick, onClose }: {
  books: Book[]; version: 'TB' | 'KJV'; lang: Lang; current: string; onPick: (code: string) => void; onClose: () => void;
}) {
  const d = t(lang);
  const currentOrd = books.find((b) => b.code === current)?.ord ?? 1;
  const [tab, setTab] = useState<'OT' | 'NT'>(currentOrd > 39 ? 'NT' : 'OT');
  const [q, setQ] = useState('');
  const name = (b: Book) => (version === 'KJV' ? b.name_kjv : b.name_tb);
  const query = q.trim().toLowerCase().replace(/\s+/g, '');
  const shown = query
    ? books.filter((b) => b.aliases.some((a) => a.replace(/\s+/g, '').startsWith(query)) || name(b).toLowerCase().replace(/\s+/g, '').includes(query))
    : books.filter((b) => (tab === 'OT' ? b.ord <= 39 : b.ord > 39));
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={d.book}>
      <div className="sheet-head">
        <div className="sheet-in" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="between" style={{ alignItems: 'center' }}>
            <h2 style={{ fontSize: 20 }}>{d.book}</h2>
            <button type="button" className="btn-ghost" onClick={onClose}>{d.close}</button>
          </div>
          <input className="field" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={d.search} autoComplete="off" />
          {!query && (
            <div className="seg" role="group">
              <button type="button" aria-pressed={tab === 'OT'} onClick={() => setTab('OT')}>{d.oldT}</button>
              <button type="button" aria-pressed={tab === 'NT'} onClick={() => setTab('NT')}>{d.newT}</button>
            </div>
          )}
        </div>
      </div>
      <div className="sheet-body">
        <div className="sheet-in book-grid">
          {shown.map((b) => (
            <button key={b.code} type="button" aria-pressed={b.code === current} onClick={() => onPick(b.code)}>
              <span style={{ fontWeight: 600 }}>{name(b)}</span>
              <span className="tiny">{b.chapter_count}</span>
            </button>
          ))}
          {shown.length === 0 && <p className="mute small">—</p>}
        </div>
      </div>
    </div>
  );
}
