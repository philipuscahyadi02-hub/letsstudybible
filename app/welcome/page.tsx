import { getContext } from '@/lib/context';
import { t } from '@/lib/i18n';
import GroupForms from '@/components/GroupForms';

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ join_error?: string; code?: string }> }) {
  const { lang, profile, groups } = await getContext({ requireGroup: false });
  const { join_error, code } = await searchParams;
  const d = t(lang);
  return (
    <main className="shell">
      <div className="page" style={{ paddingBottom: 40 }}>
        <p className="eyebrow">Hi, {profile?.display_name || 'friend'}</p>
        <h1>{d.welcomeTitle}</h1>
        <p className="mute" style={{ fontSize: 16 }}>{d.welcomeBody}</p>
        {join_error && <p className="error">{lang === 'id' ? 'Kode undangan tidak valid atau grup sudah penuh.' : 'That invite code is invalid or the group is full.'}</p>}
        <GroupForms lang={lang} defaultCode={code} />
        {groups.length > 0 && <a className="btn-text" href="/">{d.back}</a>}
      </div>
    </main>
  );
}
