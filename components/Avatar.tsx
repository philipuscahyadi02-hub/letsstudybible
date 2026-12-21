export default function Avatar({ name, url, me, off, lg }: { name: string; url?: string | null; me?: boolean; off?: boolean; lg?: boolean }) {
  const cls = ['av', me ? 'me' : '', off ? 'off' : '', lg ? 'lg' : ''].join(' ');
  return (
    <span className={cls} aria-hidden="true">
      {url ? <img src={url} alt="" referrerPolicy="no-referrer" /> : (name || '?').charAt(0).toUpperCase()}
    </span>
  );
}

export const Chevron = () => (
  <svg className="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
);
