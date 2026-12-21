'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { t, type Lang } from '@/lib/i18n';

const icons: Record<string, React.ReactNode> = {
  today: <><circle cx="12" cy="12" r="9" /><path d="M8 12l3 3 5-6" /></>,
  board: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  group: <><circle cx="9" cy="9" r="3.5" /><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><circle cx="17" cy="8" r="2.5" /><path d="M16 13.6c2.8.2 5 2.2 5 5" /></>,
  notes: <><path d="M5 4h11l3 3v13H5z" /><path d="M9 10h6M9 14h6M9 18h3" /></>,
  awards: <><circle cx="12" cy="9" r="5" /><path d="M9 13.5l-2 7.5 5-3 5 3-2-7.5" /></>,
};

export default function Nav({ lang }: { lang: Lang }) {
  const path = usePathname();
  const d = t(lang);
  if (path.startsWith('/log') || path === '/notes/new' || path.endsWith('/edit')) return null;
  const items = [
    { href: '/', key: 'today', label: d.today, active: path === '/' || path.startsWith('/log') },
    { href: '/board', key: 'board', label: d.board, active: path.startsWith('/board') },
    { href: '/notes', key: 'notes', label: lang === 'id' ? 'Catatan' : 'Notes', active: path.startsWith('/notes') },
    { href: '/awards', key: 'awards', label: lang === 'id' ? 'Sertifikat' : 'Awards', active: path.startsWith('/awards') },
    { href: '/group', key: 'group', label: d.group, active: path.startsWith('/group') || path.startsWith('/settings') },
  ];
  return (
    <nav className="nav" aria-label="Main">
      <div className="nav-in">
        {items.map((it) => (
          <Link key={it.key} href={it.href} aria-current={it.active ? 'page' : undefined}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[it.key]}</svg>
            {it.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
