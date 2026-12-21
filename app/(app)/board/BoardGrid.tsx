'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { t, type Lang } from '@/lib/i18n';

export default function BoardGrid({ members, cells, lastDay, perDay, month, lang }: {
  members: { id: string; name: string }[];
  cells: Record<string, Record<number, string[]>>;
  lastDay: number; perDay: number[]; month: string; lang: Lang;
}) {
  const d = t(lang);
  const [sel, setSel] = useState<{ user: string; day: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => { if (wrap.current) wrap.current.scrollLeft = wrap.current.scrollWidth; }, []);
  const days = Array.from({ length: lastDay }, (_, i) => i + 1);
  const picked = sel ? cells[sel.user]?.[sel.day] : undefined;
  const pickedName = sel ? members.find((m) => m.id === sel.user)?.name : '';

  return (
    <>
      <section className="card" style={{ padding: '12px 0 12px 12px' }}>
        <div className="grid-wrap" ref={wrap}>
          <div className="grid">
            <div className="grid-row">
              <span className="grid-name tiny mute">{d.dayLabel}</span>
              {days.map((n) => <span key={n} className="grid-head">{n}</span>)}
              <span className="grid-total tiny mute">Σ</span>
            </div>
            {members.map((m) => (
              <div key={m.id} className="grid-row">
                <Link className="grid-name" href={`/board/member/${m.id}?m=${month}`} style={{ textDecoration: 'underline', textDecorationColor: 'var(--line)' }}>{m.name}</Link>
                {days.map((n) => {
                  const on = !!cells[m.id]?.[n];
                  const isSel = sel?.user === m.id && sel.day === n;
                  return (
                    <button key={n} type="button" className={`grid-cell${on ? ' on' : ''}${isSel ? ' sel' : ''}`}
                      aria-label={`${m.name}, ${n}: ${on ? cells[m.id][n].join(', ') : d.noReading}`}
                      onClick={() => setSel({ user: m.id, day: n })} />
                  );
                })}
                <span className="grid-total">{Object.keys(cells[m.id] ?? {}).length}</span>
              </div>
            ))}
            <div className="grid-row" style={{ marginTop: 4, paddingTop: 6, borderTop: '1px solid var(--line)' }}>
              <span className="grid-name tiny mute">{d.readers}</span>
              {perDay.map((c, i) => <span key={i} className="grid-head" style={c ? { color: 'var(--ink)', fontWeight: 600 } : undefined}>{c || '·'}</span>)}
              <span className="grid-total" />
            </div>
          </div>
        </div>
      </section>
      {sel && (
        <section className="soft" aria-live="polite">
          <p className="small">{pickedName} · {sel.day} {month.slice(0, 7)}</p>
          <p style={{ fontWeight: 600, fontSize: 16 }}>{picked ? picked.join(' · ') : d.noReading}</p>
        </section>
      )}
    </>
  );
}
