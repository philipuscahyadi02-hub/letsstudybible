import Link from 'next/link';
import { headers } from 'next/headers';
import { getContext } from '@/lib/context';
import { t } from '@/lib/i18n';
import GroupSwitcher from '@/components/GroupSwitcher';
import { InviteBox, MemberActions, LeaveButton } from './GroupClient';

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

  return (
    <main className="page">
      <header>
        {groups.length > 1 && <GroupSwitcher groups={groups} current={group!.id} />}
        <h1>{group!.name}</h1>
        <p className="eyebrow">{d.nMembers(members.length)} · {roleLabel[myRole]}</p>
      </header>

      {sp.created && <p className="soft">{lang === 'id' ? 'Grup dibuat! Bagikan link di bawah ke anggotamu.' : 'Group created! Share the link below with your members.'}</p>}

      <InviteBox lang={lang} groupId={group!.id} groupName={group!.name} code={group!.invite_code} origin={origin} canReset={isAdmin} />

      <section className="card">
        <h2 style={{ fontSize: 16, marginBottom: 4 }}>{d.members}</h2>
        <div className="list">
          {members.map((m) => (
            <div key={m.id} className="list-item">
              <span className="row">
                <span className="avatar">{m.avatar ? <img src={m.avatar} alt="" referrerPolicy="no-referrer" /> : m.name.charAt(0)}</span>
                <span>
                  <span style={{ display: 'block', fontWeight: 600 }}>{m.name}{m.id === userId ? (lang === 'id' ? ' (kamu)' : ' (you)') : ''}</span>
                  <span className="tiny mute">{roleLabel[m.role]}</span>
                </span>
              </span>
              {m.id !== userId && isAdmin && m.role !== 'owner' && (myRole === 'owner' || m.role === 'member') && (
                <MemberActions lang={lang} groupId={group!.id} userId={m.id} role={m.role} isOwner={myRole === 'owner'} />
              )}
            </div>
          ))}
        </div>
      </section>

      <Link className="btn-text" href="/welcome" style={{ alignSelf: 'flex-start' }}>+ {d.otherGroups}</Link>
      {myRole !== 'owner' && <LeaveButton lang={lang} groupId={group!.id} />}
      {myRole === 'owner' && (
        <p className="tiny mute">{lang === 'id' ? 'Pemilik grup harus menyerahkan kepemilikan sebelum keluar.' : 'The owner must hand over ownership before leaving.'}</p>
      )}
    </main>
  );
}
