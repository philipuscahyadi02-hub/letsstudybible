import type { createClient } from '@/lib/supabase/server';
import { loadEntries, byPersonDay } from '@/lib/board';

type Client = Awaited<ReturnType<typeof createClient>>;

export const PAGE = 20;

export type Note = {
  id: string; user_id: string; group_id: string | null; read_date: string | null; body: string;
  hidden_by: string | null; created_at: string; updated_at: string;
  author: { name: string; avatar: string | null };
  refs: string[]; amens: number; myAmen: boolean; comments: number;
};

const COLS = 'id, user_id, group_id, read_date, body, hidden_by, created_at, updated_at, profiles!reflections_user_id_fkey(display_name, avatar_url)';

// Notes for the forum of one group, or all of the signed-in user's own notes, newest first.
export async function loadNotes(supabase: Client, opts: { groupId?: string; mine?: string; before?: string; id?: string }, version: 'TB' | 'KJV', me: string) {
  let q = supabase.from('reflections').select(COLS).order('created_at', { ascending: false });
  if (opts.id) q = q.eq('id', opts.id);
  else {
    if (opts.groupId) q = q.eq('group_id', opts.groupId);
    if (opts.mine) q = q.eq('user_id', opts.mine);
    if (opts.before) q = q.lt('created_at', opts.before);
    q = q.limit(PAGE + 1);
  }
  const { data, error } = await q;
  if (error) throw error;
  const rows = (data ?? []) as any[];
  const more = !opts.id && rows.length > PAGE;
  const list = more ? rows.slice(0, PAGE) : rows;
  return { notes: await enrich(supabase, list, version, me), more };
}

async function enrich(supabase: Client, rows: any[], version: 'TB' | 'KJV', me: string): Promise<Note[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const authors = [...new Set(rows.map((r) => r.user_id as string))];
  const dates = rows.map((r) => r.read_date).filter(Boolean) as string[];
  const from = dates.length ? dates.reduce((a, b) => (a < b ? a : b)) : null;
  const to = dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : null;

  const [reacts, comments, entries] = await Promise.all([
    supabase.from('reactions').select('reflection_id, user_id').in('reflection_id', ids),
    supabase.from('comments').select('reflection_id').in('reflection_id', ids).is('hidden_by', null),
    from && to ? loadEntries(supabase, authors, from, to, version) : Promise.resolve([]),
  ]);
  const days = byPersonDay(entries);
  const amens = new Map<string, number>(), mine = new Set<string>(), counts = new Map<string, number>();
  for (const r of reacts.data ?? []) {
    amens.set(r.reflection_id, (amens.get(r.reflection_id) ?? 0) + 1);
    if (r.user_id === me) mine.add(r.reflection_id);
  }
  for (const c of comments.data ?? []) counts.set(c.reflection_id, (counts.get(c.reflection_id) ?? 0) + 1);

  return rows.map((r) => ({
    id: r.id, user_id: r.user_id, group_id: r.group_id, read_date: r.read_date, body: r.body,
    hidden_by: r.hidden_by, created_at: r.created_at, updated_at: r.updated_at,
    author: { name: r.profiles?.display_name || '—', avatar: r.profiles?.avatar_url ?? null },
    refs: r.read_date ? days.get(r.user_id + '|' + r.read_date)?.refs ?? [] : [],
    amens: amens.get(r.id) ?? 0, myAmen: mine.has(r.id), comments: counts.get(r.id) ?? 0,
  }));
}

// "5 min ago", "3 h ago", "Yesterday 21:04", "12 Dec" — in Jakarta time.
export function ago(ts: string, lang: 'en' | 'id') {
  const s = (Date.now() - new Date(ts).getTime()) / 1000;
  const id = lang === 'id';
  if (s < 60) return id ? 'baru saja' : 'just now';
  if (s < 3600) return id ? `${Math.floor(s / 60)} mnt lalu` : `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return id ? `${Math.floor(s / 3600)} jam lalu` : `${Math.floor(s / 3600)} h ago`;
  return new Intl.DateTimeFormat(id ? 'id-ID' : 'en-GB', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' }).format(new Date(ts));
}
