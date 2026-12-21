// All "days" are calendar days in Asia/Jakarta, as ISO strings (YYYY-MM-DD).
export const TZ = 'Asia/Jakarta';

export function todayJakarta(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function monthStart(iso: string): string {
  return iso.slice(0, 8) + '01';
}

export function daysInMonth(iso: string): number {
  const [y, m] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function addMonths(isoMonthStart: string, n: number): string {
  const [y, m] = isoMonthStart.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

export function formatDay(iso: string, lang: 'en' | 'id', opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-GB', { ...opts, timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'));
}

export function formatMonth(isoMonthStart: string, lang: 'en' | 'id') {
  return formatDay(isoMonthStart, lang, { month: 'long', year: 'numeric' });
}

export function formatTime(ts: string) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
}

// Consecutive read days ending today, or yesterday if today isn't logged yet.
export function currentStreak(days: Set<string>, today: string): number {
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export function longestStreak(days: Set<string>): number {
  const sorted = [...days].sort();
  let best = 0, run = 0, prev = '';
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}
