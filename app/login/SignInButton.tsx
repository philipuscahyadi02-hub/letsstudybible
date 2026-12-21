'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

// Our own Google button. It sends the user straight to Google's account chooser with
// redirect_uri = this app (/auth/google), so Google shows "Let's Study Bible" and
// letsstudybible.vercel.app — never supabase.co. Google returns an ID token, which
// /auth/google hands to Supabase.

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
export const NONCE_KEY = 'lsb_google_nonce';

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const GoogleG = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
    <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
  </svg>
);

export default function SignInButton({ next }: { next: string }) {
  const [busy, setBusy] = useState(false);

  const google = async () => {
    if (!CLIENT_ID) return;
    setBusy(true);
    const raw = crypto.randomUUID() + crypto.randomUUID();
    const state = crypto.randomUUID();
    sessionStorage.setItem(NONCE_KEY, JSON.stringify({ raw, state, next }));
    const p = new URLSearchParams({
      client_id: CLIENT_ID,
      redirect_uri: `${window.location.origin}/auth/google`,
      response_type: 'id_token',
      scope: 'openid email profile',
      nonce: await sha256(raw),
      state,
      prompt: 'select_account',
    });
    window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${p}`);
  };

  // Fallback through Supabase's own Google flow (shows supabase.co on Google's screen).
  const fallback = async () => {
    setBusy(true);
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) setBusy(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={{ fontWeight: 800, fontSize: 20, textAlign: 'center' }}>Sign in to start reading</p>
      <button type="button" className="google-btn" onClick={google} disabled={busy}>
        <span className="google-g"><GoogleG /></span>
        <span>{busy ? 'Opening Google…' : 'Continue with Google'}</span>
      </button>
      <button type="button" className="btn-text" style={{ color: 'var(--mute)', fontWeight: 500, fontSize: 12, minHeight: 36, textDecoration: 'underline', textUnderlineOffset: 3 }} onClick={fallback} disabled={busy}>
        Button not working? Try another way
      </button>
    </div>
  );
}
