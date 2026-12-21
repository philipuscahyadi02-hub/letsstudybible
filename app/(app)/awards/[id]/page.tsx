import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getContext } from '@/lib/context';
import { t } from '@/lib/i18n';
import { formatMonth } from '@/lib/dates';
import CertificateDownload from './CertificateDownload';

export default async function CertificatePage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, lang } = await getContext();
  const d = t(lang);
  const { id } = await params;
  const { data: cert } = await supabase.from('certificates')
    .select('id, user_id, month, tier, days_read, chapters_read, status, groups(name), profiles(display_name)')
    .eq('id', id).maybeSingle();
  if (!cert) notFound();
  const c = cert as any;
  const name = c.profiles?.display_name ?? '—';
  const groupName = c.groups?.name ?? '';
  const tierName = d.tiers[c.tier as keyof typeof d.tiers];
  const monthLabel = formatMonth(c.month, lang);
  const id_ = lang === 'id';

  return (
    <main className="page">
      <header className="row" style={{ marginLeft: -8 }}>
        <Link href="/awards" aria-label={d.back} className="icon-btn" style={{ border: 0, background: 'transparent' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <span className="eyebrow">{id_ ? 'Sertifikat' : 'Certificate'}</span>
        {c.status === 'draft' && <span className="pill gray">{id_ ? 'Draf' : 'Draft'}</span>}
      </header>

      <section className="cert">
        <p className="cert-kicker">{groupName} · Let&apos;s Study Bible</p>
        <p className="small" style={{ marginTop: 18, opacity: 0.8 }}>{id_ ? 'Diberikan kepada' : 'Awarded to'}</p>
        <p className="cert-name">{name}</p>
        <p className="small" style={{ opacity: 0.8 }}>{id_ ? 'atas kesetiaan membaca Alkitab di' : 'for faithful Bible reading in'} {monthLabel}</p>
        <span className="cert-tier">{tierName}</span>
        <div className="cert-stats">
          <div><b>{c.days_read}</b><span className="tiny">{id_ ? 'hari membaca' : 'days read'}</span></div>
          <div><b>{c.chapters_read}</b><span className="tiny">{d.chaptersWord}</span></div>
        </div>
      </section>

      {c.status === 'published' && (
        <CertificateDownload lang={lang} name={name} group={groupName} tier={tierName} month={monthLabel} days={c.days_read} chapters={c.chapters_read} />
      )}
    </main>
  );
}
