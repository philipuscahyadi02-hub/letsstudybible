'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { setActiveGroup } from '@/app/actions';
import type { Group } from '@/lib/context';
import { feedback } from '@/lib/feedback';
import { useToast } from './Toaster';

export default function GroupSwitcher({ groups, current }: { groups: Group[]; current: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const toast = useToast();
  if (groups.length < 2) {
    return <p className="eyebrow" style={{ fontWeight: 600, color: 'var(--accent)' }}>{groups[0]?.name}</p>;
  }
  return (
    <label className="row" style={{ gap: 4 }}>
      <span className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Group</span>
      <select
        value={current}
        disabled={pending}
        onChange={(e) => { const g = groups.find((x) => x.id === e.target.value); start(async () => { await setActiveGroup(e.target.value); feedback('tap'); if (g) toast({ text: g.name }); router.refresh(); }); }}
        style={{ border: 0, background: 'transparent', color: 'var(--accent)', fontWeight: 600, fontSize: 14, padding: '6px 0', minHeight: 36 }}
      >
        {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
    </label>
  );
}
