'use client';

import { useState } from 'react';
import type { Book } from '@/lib/context';
import type { Lang } from '@/lib/i18n';

// Full book list: recent books on top, Old/New Testament tabs, search one tap away (no keyboard on open).
export default function BookSheet({ books, version, lang, current, recent, onPick, onClose }: {
  books: Book[]; version: 'TB' | 'KJV'; lang: Lang; current: string; recent: string[];
  onPick: (code: string) => void; onClose: () => void;
}) {
  const L = (en: string, id: string) => (lang === 'id' ? id : en);
  const currentOrd = books.find((b) => b.code === current)?.ord ?? 1;
  const [tab, setTab] = useState<'OT' | 'NT'>(currentOrd > 39 ? 'NT' : 'OT');
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const name = (b: Book) => (version === 'KJV' ? b.name_kjv : b.name_tb);
  const query = q.trim().toLowerCase().replace(/\s+/g, '');
  const shown = query
    ? books.filter((b) => b.aliases.some((a) => a.replace(/\s+/g, '').startsWith(query)) || name(b).toLowerCase().replace(/\s+/g, '').includes(query))
    : books.filter((b) => (tab === 'OT' ? b.ord <= 39 : b.ord > 39));
  const recentBooks = recent.map((c) => books.find((b) => b.code === c)).filter(Boolean) as Book[];

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={L('Choose a book', 'Pilih kitab')}>
      <div className="sheet-head">
        <div className="sheet-in" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="between" style={{ alignItems: 'center' }}>
            <h2 style={{ fontSize: 20 }}>{L('Choose a book', 'Pilih kitab')}</h2>
            <button type="button" className="btn-ghost" onClick={onClose}>{L('Close', 'Tutup')}</button>
          </div>
          {searching ? (
            <input className="field" autoFocus value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off"
              placeholder={L('Type a book: rom, mzm, john…', 'Ketik kitab: rom, mzm, yoh…')} aria-label={L('Search books', 'Cari kitab')} />
          ) : (
            <button type="button" className="field search-btn" onClick={() => setSearching(true)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
              {L('Search books', 'Cari kitab')}
            </button>
          )}
          {!query && (
            <div className="seg" role="group">
              <button type="button" aria-pressed={tab === 'OT'} onClick={() => setTab('OT')}>{L('Old Testament', 'Perjanjian Lama')}</button>
              <button type="button" aria-pressed={tab === 'NT'} onClick={() => setTab('NT')}>{L('New Testament', 'Perjanjian Baru')}</button>
            </div>
          )}
        </div>
      </div>
      <div className="sheet-body">
        <div className="sheet-in" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {!query && recentBooks.length > 0 && (
            <section>
              <p className="lbl">{L('Recent', 'Terakhir dibaca')}</p>
              <div className="chips">
                {recentBooks.map((b) => (
                  <button key={b.code} type="button" className="chip" aria-pressed={b.code === current} onClick={() => onPick(b.code)}>{name(b)}</button>
                ))}
              </div>
            </section>
          )}
          <div className="book-grid">
            {shown.map((b) => (
              <button key={b.code} type="button" aria-pressed={b.code === current} onClick={() => onPick(b.code)}>
                <span style={{ fontWeight: 600 }}>{name(b)}</span>
                <span className="tiny">{b.chapter_count}</span>
              </button>
            ))}
            {shown.length === 0 && <p className="mute small">{L('No book matches', 'Kitab tidak ditemukan')}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
