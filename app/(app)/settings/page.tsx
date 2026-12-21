import { cookies } from 'next/headers';
import { getContext } from '@/lib/context';
import { t } from '@/lib/i18n';
import SettingsForm from './SettingsForm';

export default async function SettingsPage() {
  const { supabase, profile, lang } = await getContext();
  const d = t(lang);
  const { data: claims } = await supabase.auth.getClaims();
  const email = (claims?.claims?.email as string) ?? '';
  const theme = ((await cookies()).get('lsb_theme')?.value as 'light' | 'dark' | undefined) ?? 'system';
  return (
    <main className="page" style={{ gap: 20 }}>
      <h1>{d.settings}</h1>
      <SettingsForm lang={lang} name={profile.display_name} version={profile.bible_version} theme={theme} email={email} />
    </main>
  );
}
