'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { t, type Lang } from '@/lib/i18n';
import { addDays, formatDay } from '@/lib/dates';
import type { Book } from '@/lib/context';

type Passage = { book: string; from: number; to: number; vFrom: string; vTo: string; showVerses: boolean };

export default function LogForm({ books, lang, version, today, last }: {
  books: Book[]; lang: Lang; version: 'TB' | 'KJV'; today: string; last: { book_code: string; chapter_to: number } | null;
}) {
  const d = t(lang);
  const router = useRouter();
  const byCode = useMemo(() => new Map(books.map((b) => [b.code, b])), [books]);
  const name = (code: string) => { const b = byCode.get(code); return b ? (version === 'KJV' ? b.name_kjv : b.name_tb) : code; };

  // Start where the reader left off: the chapter after their last one.
  const start = (): Passage => {
    if (last) {
      const b = byCode.get(last.book_code);
      if (b && last.chapter_to < b.chapter_count) return { book: b.code, from: last.chapter_to + 1, to: last.chapter_to + 1, vFrom: '', vTo: '', showVerses: false };
      if (b) { const nb = books.find((x) => x.ord === b.ord + 1); if (nb) return { book: nb.code, from: 1, to: 1, vFrom: '', vTo: '', showVerses: false }; }
    }
    return { book: 'Gen', from: 1, to: 1, vFrom: '', vTo: '', showVerses: false };
  };

  const [day, setDay] = useState(0);
  const [passages, setPassages] = useState<Passage[]>([start()]);
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const p = passages[active];
  const max = byCode.get(p.book)?.chapter_count ?? 1;
  const update = (patch: Partial<Passage>) => setPassages((ps) => ps.map((x, i) => (i === active ? { ...x, ...patch } : x)));
  const clamp = (n: number) => Math.max(1, Math.min(max, n || 1));
  const setFrom = (n: number) => { const f = clamp(n); update({ from: f, to: Math.max(f, p.to > max ? f : p.to) }); };
  const setTo = (n: number) => update({ to: Math.max(p.from, clamp(n)) });

  const q = query.trim().toLowerCase();
  const filtered = q
    ? books.filter((b) => b.name_tb.toLowerCase().includes(q) || b.name_kjv.toLowerCase().includes(q) || b.aliases.some((a) => a.startsWith(q.replace(/\s+/g, ''))))
    : books;

  const summary = passages.map((x) => {
    const ch = x.from === x.to ? `${x.from}` : `${x.from}–${x.to}`;
    return x.showVerses && x.vFrom ? `${name(x.book)} ${x.from}:${x.vFrom}${x.vTo ? '–' + x.vTo : ''}` : `${name(x.book)} ${ch}`;
  }).join(' · ');
  const totalCh = passages.reduce((s, x) => s + (x.to - x.from + 1), 0);
  const dates = [today, addDays(today, -1), addDays(today, -2)];
  const dayLabels = [d.today, d.yesterday, d.twoDaysAgo];

  const save = async () => {
    setBusy(true); setError('');
    const supabase = createClient();
    const rows = passages.map((x) => {
      const verses = x.showVerses && x.vFrom ? { verse_from: Number(x.vFrom), verse_to: x.vTo ? Number(x.vTo) : null, chapter_to: x.from } : { verse_from: null, verse_to: null, chapter_to: x.to };
      return { read_date: dates[day], book_code: x.book, chapter_from: x.from, ...verses };
    });
    const { error: err } = await supabase.from('reading_entries').insert(rows);
    if (err) { setError(d.errorGeneric); setBusy(false); return; }
    router.push('/?saved=1');
    router.refresh();
  };

  return (
    <main className="page" style={{ gap: 18 }}>
      <header className="row" style={{ marginLeft: -8 }}>
        <Link href="/" aria-label={d.back} className="icon-btn" style={{ border: 0, background: 'transparent' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <h1 style={{ fontSize: 24 }}>{d.logChapters}</h1>
      </header>

      <section>
        <p className="lbl">{d.dayLabel}</p>
        <div className="chips">
          {dayLabels.map((label, i) => (
            <button key={label} type="button" className="chip" aria-pressed={day === i} onClick={() => setDay(i)}>{label}</button>
          ))}
        </div>
        <p className="tiny mute" style={{ marginTop: 6 }}>{d.olderLocked}</p>
      </section>

      {passages.length > 1 && (
        <div className="chips">
          {passages.map((x, i) => (
            <button key={i} type="button" className="chip" aria-pressed={active === i} onClick={() => setActive(i)}>
              {name(x.book)} {x.from === x.to ? x.from : `${x.from}–${x.to}`}
            </button>
          ))}
        </div>
      )}

      <section>
        <label className="lbl" htmlFor="book-search">{d.book}</label>
        <input id="book-search" className="field" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={d.search} autoComplete="off" />
        <div className="books" role="listbox" aria-label={d.book}>
          {filtered.map((b) => (
            <button key={b.code} type="button" role="option" aria-selected={b.code === p.book} aria-pressed={b.code === p.book}
              onClick={() => { update({ book: b.code, from: 1, to: 1, vFrom: '', vTo: '' }); setQuery(''); }}>
              <span>{name(b.code)}</span>
              <span className="small mute">{b.chapter_count} {d.chaptersWord}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <p className="lbl">{d.chapters} · {name(p.book)}</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          {([[d.from, p.from, setFrom], [d.to, p.to, setTo]] as const).map(([label, val, set]) => (
            <div key={label} className="card" style={{ padding: '10px 12px' }}>
              <p className="tiny mute">{label}</p>
              <div className="stepper">
                <button type="button" aria-label={`${label} −`} onClick={() => set(val - 1)}>−</button>
                <input inputMode="numeric" aria-label={label} value={val} onChange={(e) => set(Number(e.target.value.replace(/\D/g, '')))} />
                <button type="button" aria-label={`${label} +`} onClick={() => set(val + 1)}>+</button>
              </div>
            </div>
          ))}
        </div>

        {p.showVerses ? (
          <div style={{ marginTop: 10 }}>
            <p className="lbl">{d.verses} · {name(p.book)} {p.from}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              <input className="field" inputMode="numeric" placeholder={d.from} value={p.vFrom} onChange={(e) => update({ vFrom: e.target.value.replace(/\D/g, '') })} />
              <input className="field" inputMode="numeric" placeholder={d.to} value={p.vTo} onChange={(e) => update({ vTo: e.target.value.replace(/\D/g, '') })} />
            </div>
            <button type="button" className="btn-text" onClick={() => update({ showVerses: false, vFrom: '', vTo: '' })}>{d.versesHint}</button>
          </div>
        ) : (
          <button type="button" className="btn-text" style={{ color: 'var(--mute)', fontWeight: 500 }} onClick={() => update({ showVerses: true })}>{d.verses}</button>
        )}

        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="btn-text" onClick={() => { setPassages((ps) => [...ps, { ...p, from: Math.min(p.to + 1, max), to: Math.min(p.to + 1, max), showVerses: false, vFrom: '', vTo: '' }]); setActive(passages.length); }}>
            {d.addAnother}
          </button>
          {passages.length > 1 && (
            <button type="button" className="btn-text btn-danger" onClick={() => { setPassages((ps) => ps.filter((_, i) => i !== active)); setActive(0); }}>{d.remove}</button>
          )}
        </div>
      </section>

      <div className="footer-bar">
        <p className="small mute" style={{ marginBottom: 10 }}>
          {formatDay(dates[day], lang)} · <b style={{ color: 'var(--ink)' }}>{summary}</b> · {totalCh} {totalCh === 1 ? d.chapter : d.chaptersWord}
        </p>
        {error && <p className="error" style={{ marginBottom: 8 }}>{error}</p>}
        <button className="btn" onClick={save} disabled={busy}>{busy ? d.saving : d.save}</button>
      </div>
    </main>
  );
}
