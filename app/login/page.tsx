import SignInButton from './SignInButton';

export const metadata = { title: "Sign in · Let's Study Bible" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
  const invited = safeNext.startsWith('/join/');
  return (
    <main className="shell">
      <div className="page" style={{ justifyContent: 'center', gap: 20, paddingBottom: 40 }}>
        <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="#3A4BDB" />
          <path d="M14 18c6-2 12-2 18 2v28c-6-4-12-4-18-2z" fill="#E6E9FF" />
          <path d="M50 18c-6-2-12-2-18 2v28c6-4 12-4 18-2z" fill="#FFFFFF" />
          <path d="M40 26l3 3 6-7" fill="none" stroke="#3A4BDB" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div>
          <h1 style={{ fontSize: 34 }}>Let&apos;s Study Bible</h1>
          <p className="mute" style={{ marginTop: 8, fontSize: 16 }}>
            Read daily with your community, see what each other reads, and grow together.
          </p>
          <p className="mute small" style={{ marginTop: 6 }}>
            Baca Alkitab setiap hari bersama komunitasmu.
          </p>
        </div>
        {invited && <p className="soft">You were invited to join a group. Sign in to continue.</p>}
        <SignInButton next={safeNext} />
        {error && <p className="error">Sign-in failed. Please try again.</p>}
      </div>
    </main>
  );
}
