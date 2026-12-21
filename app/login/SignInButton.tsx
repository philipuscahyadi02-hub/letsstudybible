'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

// Google's own sign-in button: Google shows the app's name and letsstudybible.vercel.app,
// then hands an ID token to Supabase. The redirect flow below is kept as a fallback.

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: Record<string, unknown>) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default function SignInButton({ next }: { next: string }) {
  const slot = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!CLIENT_ID) return;
    let cancelled = false;
    const rawNonce = crypto.randomUUID() + crypto.randomUUID();

    const setup = async () => {
      if (cancelled || !window.google || !slot.current) return;
      const hashed = await sha256(rawNonce);
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        nonce: hashed,
        ux_mode: 'popup',
        use_fedcm_for_button: true,
        callback: async (res: { credential: string }) => {
          setBusy(true); setError('');
          const supabase = createClient();
          const { error: err } = await supabase.auth.signInWithIdToken({ provider: 'google', token: res.credential, nonce: rawNonce });
          if (err) { setBusy(false); setError('Sign-in failed. Please try again.'); return; }
          window.location.assign(next);
        },
      });
      const width = Math.min(400, slot.current.clientWidth || 320);
      window.google.accounts.id.renderButton(slot.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', logo_alignment: 'left', width });
      setReady(true);
    };

    if (window.google) setup();
    else {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = setup;
      document.head.appendChild(s);
    }
    return () => { cancelled = true; };
  }, [next]);

  const redirectFlow = async () => {
    setBusy(true);
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error: err } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (err) setBusy(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={{ fontWeight: 800, fontSize: 20, textAlign: 'center' }}>Sign in to start reading</p>
      <div ref={slot} className="gsi-slot" style={{ opacity: busy ? 0.5 : 1 }} />
      {!ready && !busy && <p className="small mute" style={{ textAlign: 'center' }}>Loading Google sign-in…</p>}
      {busy && <p className="small mute" style={{ textAlign: 'center' }}>Signing you in…</p>}
      {error && <p className="error" style={{ textAlign: 'center' }}>{error}</p>}
      <button type="button" className="btn-text" style={{ color: 'var(--mute)', fontWeight: 500, fontSize: 12, minHeight: 36, textDecoration: 'underline', textUnderlineOffset: 3 }} onClick={redirectFlow} disabled={busy}>
        Button not working? Try another way
      </button>
    </div>
  );
}
