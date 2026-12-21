import Link from 'next/link';
import { cookies } from 'next/headers';
import { getContext } from '@/lib/context';
import { t } from '@/lib/i18n';
import SettingsForm from './SettingsForm';
import { getFlow } from '@/lib/flow';

export default async function SettingsPage() {
  const { supabase, profile, lang } = await getContext();
  const d = t(lang);
  const { data: claims } = await supabase.auth.getClaims();
  const email = (claims?.claims?.email as string) ?? '';
  const flow = await getFlow();
  const theme = ((await cookies()).get('lsb_theme')?.value as 'light' | 'dark' | undefined) ?? 'system';
  return (
    <main className="page" style={{ gap: 20 }}>
      <header className="row">
        <Link href="/group" className="icon-btn" aria-label={d.back}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <h1>{d.settings}</h1>
      </header>
      <SettingsForm lang={lang} name={profile.display_name} version={profile.bible_version} theme={theme} email={email} flow={flow} />
    </main>
  );
}
