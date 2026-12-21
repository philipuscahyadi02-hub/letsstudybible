'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { addDays, formatDay } from '@/lib/dates';
import { runs, saveReadings, removeReadings, celebrationFor, bookLabel, bookRound, type Passage, type Shelf } from '@/lib/reading';
import { feedback } from '@/lib/feedback';
import { useToast } from '@/components/Toaster';
import Avatar from '@/components/Avatar';
import BookSheet from '@/components/BookSheet';
import type { Book } from '@/lib/context';
import type { MyStats } from '@/lib/today';
import type { Lang } from '@/lib/i18n';

export type BookRow = { user_id: string; read_date: string; chapter_from: number; chapter_to: number; verse_from: number | null };
type Member = { id: string; first: string; name: string; avatar: string | null };

const tierName = (t: string) => ({ good_job: 'Good Job', great: 'Great', excellent: 'Excellent' } as Record<string, string>)[t] ?? t;

export async function fetchBookRows(book: string, ids: string[]) {
  const { data } = await createClient().from('reading_entries')
    .select('user_id, read_date, chapter_from, chapter_to, verse_from').eq('book_code', book).in('user_id', ids);
  return (data ?? []) as BookRow[];
}

// Flow B — Bible map: the current book as a grid of chapters; tap the ones you read, mark them.
export default function BibleMap({ books, lang, version, today, me, members, initialBook, initialRows, stats, recent, shelf }: {
  books: Book[]; lang: Lang; version: 'TB' | 'KJV'; today: string; me: string; members: Member[];
  initialBook: string; initialRows: BookRow[]; stats: MyStats; recent: string[]; shelf: Shelf;
}) {
  const L = (en: string, id: string) => (lang === 'id' ? id : en);
  const router = useRouter();
  const toast = useToast();
  const byCode = useMemo(() => new Map(books.map((b) => [b.code, b])), [books]);
  const [book, setBook] = useState(initialBook);
  const [rows, setRows] = useState(initialRows);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [day, setDay] = useState(0);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [loggedToday, setLoggedToday] = useState(stats.loggedToday);

  const b = byCode.get(book)!;
  const name = bookLabel(b, version);
  const dates = [today, addDays(today, -1), addDays(today, -2)];
  const dayLabels = [L('Today', 'Hari ini'), L('Yesterday', 'Kemarin'), formatDay(dates[2], lang, { weekday: 'short', day: 'numeric' })];

  const chaptersOf = (r: BookRow) => Array.from({ length: r.chapter_to - r.chapter_from + 1 }, (_, i) => r.chapter_from + i);
  const mineRows = rows.filter((r) => r.user_id === me);
  // Only the current round counts: a finished book starts empty again for the next read-through.
  const round = bookRound(mineRows, b.chapter_count);
  const readEver = round.current;
  const readToday = new Set(mineRows.filter((r) => r.read_date === today && !r.verse_from).flatMap(chaptersOf).filter((c) => readEver.has(c)));
  const finishedRecently = !!round.lastDone && round.lastDone >= addDays(today, -2) && readEver.size === 0;
  const nextBook = books.find((x) => x.ord === b.ord + 1) ?? books[0];
  const progress = members.map((m) => ({ m, n: bookRound(rows.filter((r) => r.user_id === m.id), b.chapter_count).current.size }))
    .filter((x) => x.n > 0).sort((a, z) => z.n - a.n);

  const pickedLabel = runs(sel).map(([f, t]) => (f === t ? `${f}` : `${f}–${t}`)).join(', ');

  const switchBook = async (code: string) => {
    setPicking(false);
    if (code === book) return;
    setBook(code); setSel(new Set());
    setRows(await fetchBookRows(code, members.map((m) => m.id)));
  };

  const toggle = (n: number) => {
    feedback('tap');
    setSel((s) => { const x = new Set(s); if (x.has(n)) x.delete(n); else x.add(n); return x; });
  };

  const mark = async () => {
    setBusy(true);
    const passages: Passage[] = runs(sel).map(([from, to]) => ({ book, from, to }));
    const date = dates[day];
    const res = await saveReadings(createClient(), date, passages);
    if (res.error) { setBusy(false); feedback('error'); toast({ text: L('Couldn’t save. Check your connection and try again.', 'Gagal menyimpan. Cek koneksi lalu coba lagi.'), tone: 'error' }); return; }
    const cheer = date === today ? celebrationFor({ streakBefore: stats.streak, loggedTodayBefore: loggedToday, monthBefore: stats.month, tiers: stats.tiers }) : null;
    const finishes = new Set([...readEver, ...sel]).size >= b.chapter_count;
    feedback(cheer || finishes ? 'celebrate' : 'save');
    const label = `${name} ${pickedLabel}`;
    toast({
      text: finishes ? L(`You finished ${name}! 🎉`, `Kamu menyelesaikan ${name}! 🎉`)
        : cheer?.kind === 'tier' ? L(`${label} · You reached ${tierName(cheer.tier)} this month!`, `${label} · Kamu mencapai ${tierName(cheer.tier)} bulan ini!`)
        : cheer?.kind === 'streak' ? L(`${label} · ${cheer.streak}-day streak!`, `${label} · Streak ${cheer.streak} hari!`)
        : L(`Marked ${label} as read`, `${label} ditandai sudah dibaca`),
      tone: cheer || finishes ? 'celebrate' : 'ok',
      undoLabel: L('Undo', 'Batal'),
      onUndo: async () => {
        await removeReadings(createClient(), res.ids);
        setRows(await fetchBookRows(book, members.map((m) => m.id)));
        router.refresh();
      },
    });
    if (date === today) setLoggedToday(true);
    setSel(new Set()); setDay(0); setBusy(false);
    setRows(await fetchBookRows(book, members.map((m) => m.id)));
    router.refresh();
  };

  return (
    <>
      <section className="map-card">
        <div className="between" style={{ alignItems: 'center' }}>
          <button type="button" className="map-book" onClick={() => setPicking(true)} aria-label={L('Change book', 'Ganti kitab')}>
            {name}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          <span className="small mute" style={{ textAlign: 'right' }}>
            {L(`${readEver.size} of ${b.chapter_count} read`, `${readEver.size} dari ${b.chapter_count} dibaca`)}
            {round.rounds > 0 && <span className="pill green" style={{ marginLeft: 6 }}>✓ {round.rounds}×</span>}
          </span>
        </div>
        <div className="tier-bar" style={{ margin: '10px 0 14px' }}><i style={{ width: `${(readEver.size / b.chapter_count) * 100}%` }} /></div>
        <div className="map-grid">
          {Array.from({ length: b.chapter_count }, (_, i) => i + 1).map((n) => {
            const cls = sel.has(n) ? 'sel' : readToday.has(n) ? 'today' : readEver.has(n) ? 'read' : '';
            return (
              <button key={n} type="button" className={cls} aria-pressed={sel.has(n)} onClick={() => toggle(n)}
                aria-label={`${name} ${n}${readToday.has(n) ? L(', read today', ', dibaca hari ini') : readEver.has(n) ? L(', read before', ', pernah dibaca') : ''}`}>{n}</button>
            );
          })}
        </div>
        {finishedRecently && (
          <div className="finish-card">
            <span style={{ fontSize: 24 }} aria-hidden="true">🎉</span>
            <span style={{ flex: 1 }}>
              <b>{L(`You finished ${name}!`, `Kamu menyelesaikan ${name}!`)}</b>
              <span className="small">{L('It leaves your “Reading now” list. Read it again any time — that starts a new round.', 'Kitab ini keluar dari daftar “Sedang dibaca”. Baca lagi kapan saja untuk putaran baru.')}</span>
            </span>
            <button type="button" className="btn-ghost" style={{ minHeight: 40, flex: 'none' }} onClick={() => switchBook(nextBook.code)}>{bookLabel(nextBook, version)} →</button>
          </div>
        )}
        <div className="map-legend tiny mute">
          <span><i className="lg today" />{L('Today', 'Hari ini')}</span>
          <span><i className="lg read" />{L('Read before', 'Pernah dibaca')}</span>
          <span><i className="lg" />{L('Not yet', 'Belum')}</span>
        </div>
        {sel.size === 0 && (
          <p className="small" style={{ marginTop: 12, fontWeight: 600 }}>
            {loggedToday ? L('Read more? Tap the chapters, then mark them.', 'Baca lagi? Ketuk pasalnya, lalu tandai.') : L('Tap the chapters you read today.', 'Ketuk pasal yang kamu baca hari ini.')}
          </p>
        )}
        <div className="row" style={{ gap: 12, marginTop: 6 }}>
          <Link href={`/log?book=${book}`} className="btn-text" style={{ fontSize: 13, color: 'var(--mute)', fontWeight: 500 }}>{L('Only part of a chapter?', 'Cuma sebagian pasal?')}</Link>
          {loggedToday && <Link href={`/log?date=${today}`} className="btn-text" style={{ fontSize: 13 }}>{L('Edit today', 'Ubah hari ini')}</Link>}
        </div>
      </section>

      {progress.length > 0 && (
        <section>
          <p className="lbl">{L(`Who's reading ${name}`, `Siapa yang membaca ${name}`)}</p>
          <div className="people">
            {progress.slice(0, 8).map(({ m, n }) => (
              <Link key={m.id} href={`/board/member/${m.id}`} className="person">
                <Avatar name={m.name} url={m.avatar} me={m.id === me} />
                <span className="who">
                  <span className="name">{m.id === me ? L('You', 'Kamu') : m.first}</span>
                  <span className="tier-bar" style={{ marginTop: 6 }}><i className={n === b.chapter_count ? 'done' : ''} style={{ width: `${(n / b.chapter_count) * 100}%` }} /></span>
                </span>
                <span className="small" style={{ fontWeight: 700 }}>{n}/{b.chapter_count}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {sel.size > 0 && (
        <div className="mark-bar">
          <div className="mark-bar-in">
            <div className="seg mini" role="group" aria-label={L('Day', 'Hari')}>
              {dayLabels.map((label, i) => <button key={i} type="button" aria-pressed={day === i} onClick={() => setDay(i)}>{label}</button>)}
            </div>
            <button type="button" className="btn" onClick={mark} disabled={busy}>
              {busy ? L('Saving…', 'Menyimpan…') : day === 0 ? L(`Mark ${name} ${pickedLabel} read today`, `Tandai ${name} ${pickedLabel} dibaca hari ini`) : L(`Mark ${name} ${pickedLabel} read`, `Tandai ${name} ${pickedLabel} dibaca`)}
            </button>
          </div>
        </div>
      )}

      {picking && <BookSheet books={books} version={version} lang={lang} current={book} recent={recent} shelf={shelf} onClose={() => setPicking(false)} onPick={switchBook} />}
    </>
  );
}
