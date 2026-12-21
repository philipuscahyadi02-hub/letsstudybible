import Link from 'next/link';
import { headers } from 'next/headers';
import { getContext } from '@/lib/context';
import { t } from '@/lib/i18n';
import Avatar from '@/components/Avatar';
import Flash from '@/components/Flash';
import { InviteBox, MemberActions, LeaveButton, SwitchButton } from './GroupClient';

export default async function GroupPage({ searchParams }: { searchParams: Promise<{ created?: string }> }) {
  const { supabase, userId, groups, group, lang } = await getContext();
  const d = t(lang);
  const sp = await searchParams;
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL || `https://${h.get('host')}`;

  const { data: rows } = await supabase.from('group_members')
    .select('user_id, role, joined_at, profiles(display_name, avatar_url)').eq('group_id', group!.id).order('joined_at');
  const order = { owner: 0, co_admin: 1, member: 2 } as const;
  const members = (rows ?? []).map((r: any) => ({
    id: r.user_id as string, role: r.role as keyof typeof order,
    name: (r.profiles?.display_name as string) || '—', avatar: r.profiles?.avatar_url as string | null,
  })).sort((a, b) => order[a.role] - order[b.role] || a.name.localeCompare(b.name));

  const myRole = group!.role;
  const isAdmin = myRole === 'owner' || myRole === 'co_admin';
  const roleLabel = { owner: d.owner, co_admin: d.coAdmin, member: d.member };
  const rolePill = { owner: 'green', co_admin: 'amber', member: 'gray' } as const;
  const you = lang === 'id' ? 'kamu' : 'you';

  return (
    <main className="page">
      <header className="between" style={{ alignItems: 'flex-start' }}>
        <div>
          <h1>{group!.name}</h1>
          <p className="eyebrow">{d.nMembers(members.length)} · {roleLabel[myRole]}</p>
        </div>
        <Link href="/settings" className="icon-btn" aria-label={d.settings} title={d.settings}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
        </Link>
      </header>

      {sp.created && <Flash param="created" cue="celebrate" tone="celebrate" text={lang === 'id' ? 'Grup dibuat! Undang anggotamu di bawah.' : 'Group created! Invite your members below.'} />}

      <InviteBox lang={lang} groupId={group!.id} groupName={group!.name} code={group!.invite_code} origin={origin} canReset={isAdmin} />

      <section>
        <p className="lbl">{d.members}</p>
        <div className="people">
          {members.map((m) => (
            <div key={m.id} className="person">
              <Avatar name={m.name} url={m.avatar} me={m.id === userId} />
              <span className="who">
                <Link href={`/board/member/${m.id}`} className="name">{m.name}{m.id === userId ? ` (${you})` : ''}</Link>
              </span>
              <span className={`pill ${rolePill[m.role]}`}>{roleLabel[m.role]}</span>
              {m.id !== userId && isAdmin && m.role !== 'owner' && (myRole === 'owner' || m.role === 'member') && (
                <MemberActions lang={lang} groupId={group!.id} userId={m.id} role={m.role} isOwner={myRole === 'owner'} name={m.name} />
              )}
            </div>
          ))}
        </div>
      </section>

      <section>
        <p className="lbl">{d.switchGroup}</p>
        <div className="people">
          {groups.map((g) => (
            <div key={g.id} className="person">
              <span className="who"><span className="name">{g.name}</span><span className="tiny mute">{roleLabel[g.role]}</span></span>
              {g.id === group!.id ? <span className="pill green">✓ {lang === 'id' ? 'Aktif' : 'Active'}</span> : <SwitchButton groupId={g.id} label={lang === 'id' ? 'Buka' : 'Open'} />}
            </div>
          ))}
          <Link href="/welcome" className="person" style={{ color: 'var(--accent)', fontWeight: 700 }}>+ {lang === 'id' ? 'Gabung atau buat grup' : 'Join or create a group'}</Link>
        </div>
      </section>

      {myRole !== 'owner' ? <LeaveButton lang={lang} groupId={group!.id} /> : (
        <p className="tiny mute">{lang === 'id' ? 'Pemilik grup harus menyerahkan kepemilikan sebelum keluar.' : 'As owner, hand over ownership before you can leave.'}</p>
      )}
    </main>
  );
}
