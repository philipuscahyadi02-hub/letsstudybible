import Link from 'next/link';
import { getContext, tiersFor } from '@/lib/context';
import { t } from '@/lib/i18n';
import { todayJakarta, monthStart, addMonths, daysInMonth, formatMonth } from '@/lib/dates';
import { loadMembers } from '@/lib/board';
import Avatar, { Chevron } from '@/components/Avatar';
import AdminCertificates from './AdminCertificates';

export default async function AwardsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { supabase, userId, group, lang } = await getContext();
  const d = t(lang);
  const sp = await searchParams;
  const today = todayJakarta();
  const thisMonth = monthStart(today);
  const isAdmin = group!.role === 'owner' || group!.role === 'co_admin';
  const adminMonths = [addMonths(thisMonth, -1), thisMonth, addMonths(thisMonth, -2)];
  const adminMonth = sp.m && adminMonths.includes(sp.m) ? sp.m : adminMonths[0];

  const [{ data: myDays }, { data: rules }, { data: certs }, members] = await Promise.all([
    supabase.from('reading_entries').select('read_date').eq('user_id', userId).gte('read_date', thisMonth),
    supabase.from('tier_rules').select('effective_month, tier, min_days').eq('group_id', group!.id),
    supabase.from('certificates').select('id, user_id, month, tier, days_read, chapters_read, status, override_reason').eq('group_id', group!.id).order('month', { ascending: false }),
    loadMembers(supabase, group!.id),
  ]);

  const daysRead = new Set((myDays ?? []).map((r) => r.read_date)).size;
  const tiers = tiersFor(rules ?? [], thisMonth, daysInMonth(today));
  const all = certs ?? [];
  const mine = all.filter((c) => c.user_id === userId && c.status === 'published');
  const latestPublished = all.find((c) => c.status === 'published')?.month;
  const wall = latestPublished ? all.filter((c) => c.status === 'published' && c.month === latestPublished) : [];
  const nameOf = new Map(members.map((m) => [m.id, m]));
  const tierOrder = { excellent: 0, great: 1, good_job: 2 } as Record<string, number>;
  const tierLabel = (x: string) => d.tiers[x as keyof typeof d.tiers];

  return (
    <main className="page">
      <header>
        <p className="eyebrow">{group!.name}</p>
        <h1>{lang === 'id' ? 'Sertifikat' : 'Awards'}</h1>
      </header>

      <section className="card">
        <div className="between">
          <h2 style={{ fontSize: 16 }}>{formatMonth(thisMonth, lang)}</h2>
          <p className="small"><b>{d.nDays(daysRead)}</b></p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
          {tiers.map((x) => {
            const done = daysRead >= x.need;
            return (
              <div key={x.tier}>
                <div className="between small">
                  <b>{tierLabel(x.tier)}</b>
                  <span className="mute">{done ? (lang === 'id' ? 'Tercapai ✓' : 'Reached ✓') : `${x.need - daysRead} ${lang === 'id' ? 'hari lagi' : 'more'} · ${x.need}`}</span>
                </div>
                <div className="tier-bar"><i className={done ? 'done' : ''} style={{ width: `${Math.min(100, Math.round((daysRead / x.need) * 100))}%` }} /></div>
              </div>
            );
          })}
        </div>
        <p className="tiny mute" style={{ marginTop: 12 }}>{lang === 'id' ? 'Sertifikat disiapkan tanggal 3 setiap bulan, lalu diterbitkan admin.' : 'Certificates are drafted on the 3rd of each month, then published by an admin.'}</p>
      </section>

      <section>
        <p className="lbl">{lang === 'id' ? 'Sertifikatku' : 'My certificates'}</p>
        {mine.length === 0 ? (
          <p className="card small mute">{lang === 'id' ? 'Belum ada. Baca minimal ' : 'None yet. Read at least '}{tiers[0].need}{lang === 'id' ? ' hari dalam sebulan untuk Good Job.' : ' days in a month for Good Job.'}</p>
        ) : (
          <div className="people">
            {mine.map((c) => (
              <Link key={c.id} href={`/awards/${c.id}`} className="person">
                <span className="who"><span className="name">{formatMonth(c.month, lang)}</span><span className="tiny mute">{d.nDays(c.days_read)} · {c.chapters_read} {d.chaptersWord}</span></span>
                <span className="pill amber">{tierLabel(c.tier)}</span>
                <Chevron />
              </Link>
            ))}
          </div>
        )}
      </section>

      {wall.length > 0 && (
        <section>
          <p className="lbl">{lang === 'id' ? 'Selamat untuk' : 'Congratulations'} · {formatMonth(latestPublished!, lang)}</p>
          <div className="people">
            {[...wall].sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier]).map((c) => {
              const m = nameOf.get(c.user_id);
              return (
                <Link key={c.id} href={`/awards/${c.id}`} className="person">
                  <Avatar name={m?.name ?? '?'} url={m?.avatar} me={c.user_id === userId} />
                  <span className="who"><span className="name">{m?.first ?? '—'}</span><span className="tiny mute">{d.nDays(c.days_read)}</span></span>
                  <span className="pill amber">{tierLabel(c.tier)}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {isAdmin && (
        <AdminCertificates
          lang={lang} groupId={group!.id} month={adminMonth} months={adminMonths.sort().reverse()}
          drafts={all.filter((c) => c.month === adminMonth).map((c) => ({ ...c, name: nameOf.get(c.user_id)?.name ?? '—' }))}
          monthLabels={Object.fromEntries(adminMonths.map((mo) => [mo, formatMonth(mo, lang)]))}
          isCurrentMonth={adminMonth === thisMonth}
        />
      )}
    </main>
  );
}
