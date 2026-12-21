'use client';

import { useState } from 'react';
import type { Lang } from '@/lib/i18n';

// Draws the certificate on a 1080×1350 canvas (Instagram/WhatsApp friendly) and shares or downloads it.
export default function CertificateDownload({ lang, name, group, tier, month, days, chapters }: {
  lang: Lang; name: string; group: string; tier: string; month: string; days: number; chapters: number;
}) {
  const id = lang === 'id';
  const [busy, setBusy] = useState(false);

  const draw = async () => {
    await document.fonts?.ready;
    const W = 1080, H = 1350;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d')!;
    const font = (w: number, s: number) => `${w} ${s}px "Plus Jakarta Sans", system-ui, sans-serif`;
    g.fillStyle = '#0F3B2A'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(242,179,61,0.55)'; g.lineWidth = 4;
    g.beginPath(); g.roundRect(48, 48, W - 96, H - 96, 40); g.stroke();
    g.textAlign = 'center'; g.fillStyle = '#F4EFE3';
    g.font = font(700, 30); g.globalAlpha = 0.75;
    g.fillText(`${group} · LET'S STUDY BIBLE`.toUpperCase(), W / 2, 190);
    g.font = font(500, 38); g.fillText(id ? 'Diberikan kepada' : 'Awarded to', W / 2, 380);
    g.globalAlpha = 1;
    let size = 92; g.font = font(800, size);
    while (g.measureText(name).width > W - 200 && size > 48) { size -= 4; g.font = font(800, size); }
    g.fillText(name, W / 2, 500);
    g.globalAlpha = 0.8; g.font = font(500, 36);
    g.fillText(id ? `atas kesetiaan membaca Alkitab di ${month}` : `for faithful Bible reading in ${month}`, W / 2, 580);
    g.globalAlpha = 1;
    g.font = font(800, 64);
    const tw = g.measureText(tier).width + 120;
    g.fillStyle = '#F2B33D'; g.beginPath(); g.roundRect((W - tw) / 2, 660, tw, 120, 60); g.fill();
    g.fillStyle = '#0F3B2A'; g.fillText(tier, W / 2, 742);
    const box = (x: number, value: string, label: string) => {
      g.fillStyle = '#164A36'; g.beginPath(); g.roundRect(x, 880, 400, 220, 32); g.fill();
      g.fillStyle = '#F4EFE3'; g.font = font(800, 96); g.fillText(value, x + 200, 1000);
      g.font = font(500, 32); g.globalAlpha = 0.75; g.fillText(label, x + 200, 1060); g.globalAlpha = 1;
    };
    box(120, String(days), id ? 'hari membaca' : 'days read');
    box(560, String(chapters), id ? 'pasal' : 'chapters');
    g.font = font(600, 28); g.globalAlpha = 0.6; g.fillStyle = '#F4EFE3';
    g.fillText('letsstudybible.vercel.app', W / 2, 1230);
    return new Promise<Blob>((res) => cv.toBlob((b) => res(b!), 'image/png'));
  };

  const fileName = `certificate-${month.replace(/\s+/g, '-').toLowerCase()}.png`;

  const share = async () => {
    setBusy(true);
    try {
      const blob = await draw();
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${tier} · ${month}` });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = fileName; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
    } catch { /* cancelled */ }
    setBusy(false);
  };

  return (
    <button type="button" className="btn" onClick={share} disabled={busy} style={{ background: 'var(--amber)', color: 'var(--on-amber)' }}>
      {busy ? '…' : id ? 'Simpan / bagikan gambar' : 'Save or share image'}
    </button>
  );
}
