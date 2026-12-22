// Sends the 3/7/30-day reading reminders. Called once a day by pg_cron (see migration).
// Body: {} = send · {"dry_run": true} = list who would get what · {"test_to": "a@b.com"} = send all three samples there.
// Auth: header x-reminder-token, checked against Vault by public.reminder_token_ok().
// Sending, either: BREVO_API_KEY + SENDER_EMAIL (Brevo, no 2-Step Verification needed)
//               or SMTP_USER + SMTP_PASS (a Gmail address + Gmail app password). SITE_URL optional.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';

const SITE = Deno.env.get('SITE_URL') ?? 'https://letsstudybible.vercel.app';
const LAUNCH = '2027-01-01'; // no reminders before launch

type Cand = { user_id: string; email: string; display_name: string; lang: string; threshold: 3 | 7 | 30; stretch_start: string; next_ref: string | null; group_name: string | null };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

// Casual Indonesian, always inviting a whole chapter (pasal) — never verses.
function compose(c: Cand) {
  const name = (c.display_name || 'teman').split(' ')[0];
  const next = c.next_ref ? `lanjut ke ${c.next_ref}` : 'mulai dari satu pasal';
  const group = c.group_name ? `Teman-teman di ${c.group_name}` : 'Teman-teman di grupmu';
  const copy = {
    3: {
      subject: `${name}, pasal berikutnya udah nunggu kamu 📖`,
      lines: [
        `Halo ${name}!`,
        `Udah 3 hari nih kamu belum nyatat bacaan. Nggak apa-apa, minggu memang kadang padat.`,
        `Yuk luangin 10 menit hari ini buat baca satu pasal — ${next}. ${group} juga lagi baca bareng.`,
      ],
      cta: 'Baca satu pasal hari ini',
    },
    7: {
      subject: `Mulai lagi yuk, ${name} — satu pasal aja cukup`,
      lines: [
        `Halo ${name},`,
        `Seminggu ini sepertinya sibuk banget ya. Nggak perlu ngejar yang ketinggalan.`,
        `Cukup mulai lagi hari ini dengan satu pasal — ${next}. Streak baru bisa dimulai dari hari ini.`,
      ],
      cta: 'Mulai lagi hari ini',
    },
    30: {
      subject: `Kami kangen kamu, ${name} 🤍`,
      lines: [
        `Halo ${name},`,
        `Udah sebulan kita nggak lihat kamu di Let's Study Bible. Kapan pun kamu siap, kami tetap di sini.`,
        `Nggak usah mikirin yang terlewat — balik lagi dengan satu pasal aja. ${group} senang kalau kamu ikut baca lagi.`,
      ],
      cta: 'Balik baca bareng',
    },
  }[c.threshold];
  const footer = `Kamu dapat email ini karena bergabung di Let's Study Bible. Atur atau matikan pengingat di Pengaturan: ${SITE}/settings`;
  const text = [...copy.lines, '', `${copy.cta}: ${SITE}`, '', '—', footer].join('\n');
  const html = `<!doctype html><html><body style="margin:0;background:#FBFAF6;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1d2a24">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #ebe6da">
<tr><td style="background:#0F3B2A;color:#F4EFE3;padding:18px 22px;font-weight:800;font-size:17px">📖 Let's Study Bible</td></tr>
<tr><td style="padding:22px;font-size:16px;line-height:1.55">
${copy.lines.map((l) => `<p style="margin:0 0 12px">${esc(l)}</p>`).join('')}
<p style="margin:20px 0 6px"><a href="${SITE}" style="display:inline-block;background:#F2B33D;color:#0F3B2A;text-decoration:none;font-weight:800;padding:13px 22px;border-radius:12px">${esc(copy.cta)}</a></p>
</td></tr>
<tr><td style="padding:14px 22px 20px;font-size:12px;color:#6b746f;border-top:1px solid #f0ece2">Kamu dapat email ini karena bergabung di Let's Study Bible. <a href="${SITE}/settings" style="color:#1F6F4A">Atur atau matikan pengingat</a>.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: copy.subject, text, html };
}

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const token = req.headers.get('x-reminder-token') ?? '';
  const { data: ok } = await supabase.rpc('reminder_token_ok', { token });
  if (!ok) return json({ error: 'unauthorized' }, 401);

  const body = await req.json().catch(() => ({}));
  const { data: cands, error } = await supabase.rpc('reminder_candidates');
  if (error) return json({ error: error.message }, 500);
  const list = (cands ?? []) as Cand[];

  if (body.dry_run) return json({ count: list.length, would_send: list.map((c) => ({ to: c.email, threshold: c.threshold, subject: compose(c).subject })) });

  const brevo = Deno.env.get('BREVO_API_KEY');
  const user = Deno.env.get('SENDER_EMAIL') ?? Deno.env.get('SMTP_USER');
  const pass = Deno.env.get('SMTP_PASS');
  if (!user || (!brevo && !pass)) return json({ error: 'sender_not_configured', pending: list.length }, 503);
  const gmail = brevo ? null : nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass } });
  const from = `"Let's Study Bible" <${user}>`;
  const mail = {
    async sendMail(m: { to: string; subject: string; text: string; html: string; from?: string }) {
      if (gmail) return gmail.sendMail({ ...m, from });
      // Brevo's HTTP API (port 443; Supabase blocks SMTP port 587).
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': brevo!, 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender: { name: "Let's Study Bible", email: user }, to: [{ email: m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text }),
      });
      if (!res.ok) throw new Error(`brevo ${res.status}: ${await res.text()}`);
    },
  };

  if (body.test_to) {
    const sample = (t: 3 | 7 | 30): Cand => ({ user_id: '', email: body.test_to, display_name: 'Lip', lang: 'id', threshold: t, stretch_start: '', next_ref: 'Roma 4', group_name: 'Komsel' });
    for (const t of [3, 7, 30] as const) {
      const m = compose(sample(t));
      await mail.sendMail({ from, to: body.test_to, subject: `[Contoh] ${m.subject}`, text: m.text, html: m.html });
    }
    return json({ sent_samples: 3, to: body.test_to });
  }

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  if (today < LAUNCH) return json({ skipped: 'before_launch', pending: list.length });

  let sent = 0;
  const failed: string[] = [];
  for (const c of list) {
    const m = compose(c);
    try {
      await mail.sendMail({ from, to: c.email, subject: m.subject, text: m.text, html: m.html });
      await supabase.from('reminder_log').insert({ user_id: c.user_id, threshold: c.threshold, stretch_start: c.stretch_start });
      sent++;
    } catch (e) {
      failed.push(`${c.user_id}: ${(e as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 400)); // gentle on sending limits
  }
  return json({ sent, failed });
});
