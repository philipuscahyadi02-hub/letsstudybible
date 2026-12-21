'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

const NONCE_KEY = 'lsb_google_nonce';

// Google sends the user back here with #id_token=…&state=… ; we hand the token to Supabase.
export default function GoogleReturn() {
  const [error, setError] = useState('');

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const token = hash.get('id_token');
    const state = hash.get('state');
    const saved = (() => { try { return JSON.parse(sessionStorage.getItem(NONCE_KEY) || 'null'); } catch { return null; } })();
    history.replaceState(null, '', '/auth/google');

    if (hash.get('error') || query.get('error')) { setError('cancelled'); return; }
    if (!token || !saved || saved.state !== state) { setError('failed'); return; }

    (async () => {
      const supabase = createClient();
      const { error: err } = await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce: saved.raw });
      sessionStorage.removeItem(NONCE_KEY);
      if (err) { setError('failed'); return; }
      const next = typeof saved.next === 'string' && saved.next.startsWith('/') && !saved.next.startsWith('//') ? saved.next : '/';
      window.location.replace(next);
    })();
  }, []);

  return (
    <main className="page" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', minHeight: '100dvh' }}>
      {!error ? (
        <>
          <span className="spinner" aria-hidden="true" />
          <p className="mute">Signing you in…</p>
        </>
      ) : (
        <>
          <p style={{ fontWeight: 800, fontSize: 20 }}>{error === 'cancelled' ? 'Sign-in cancelled' : 'Sign-in didn’t work'}</p>
          <p className="mute">Please try again.</p>
          <Link href="/login" className="btn" style={{ maxWidth: 320 }}>Back to sign in</Link>
        </>
      )}
    </main>
  );
}
