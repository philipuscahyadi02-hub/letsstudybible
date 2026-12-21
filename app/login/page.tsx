import SignInButton from './SignInButton';

export const metadata = { title: "Sign in · Let's Study Bible" };

const features = [
  { icon: 'M4 6h16M4 12h10M4 18h7', en: 'See what your group reads today', id: 'Lihat bacaan grupmu hari ini' },
  { icon: 'M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-8z', en: 'Keep your daily streak going', id: 'Jaga streak harianmu' },
  { icon: 'M12 3l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z', en: 'Earn your monthly certificate', id: 'Raih sertifikat bulanan' },
];

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
  const invited = safeNext.startsWith('/join/');
  return (
    <main className="login">
      <section className="login-hero">
        <div className="login-in">
          <div className="row" style={{ gap: 10 }}>
            <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#F4EFE3" /><path d="M14 19c6-2.5 12-2.5 18 1.5v27c-6-4-12-4-18-1.5z" fill="#0F3B2A" /><path d="M50 19c-6-2.5-12-2.5-18 1.5v27c6-4 12-4 18-1.5z" fill="#F2B33D" /></svg>
            <span style={{ fontWeight: 800, fontSize: 16 }}>Let&apos;s Study Bible</span>
          </div>
          <h1 className="login-title">Read daily.<br />Together.</h1>
          <p className="login-sub">Baca Alkitab setiap hari, bersama komunitasmu.</p>
          <ul className="login-feats">
            {features.map((f) => (
              <li key={f.en}>
                <span className="feat-ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={f.icon} /></svg></span>
                <span><b>{f.en}</b><br /><span className="feat-id">{f.id}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="login-form">
        <div className="login-in" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {invited && <p className="soft" style={{ fontWeight: 600 }}>You&apos;ve been invited to a group. Sign in to join. · Kamu diundang ke sebuah grup.</p>}
          <SignInButton next={safeNext} />
          {error && <p className="error" style={{ textAlign: 'center' }}>Sign-in failed. Please try again.</p>}
          <p className="tiny mute" style={{ textAlign: 'center' }}>We only use your name and photo from Google. No Bible text, no ads.</p>
        </div>
      </section>
    </main>
  );
}
