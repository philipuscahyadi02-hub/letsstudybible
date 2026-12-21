import { formatRef, getBooks, type Entry } from '@/lib/context';
import type { createClient } from '@/lib/supabase/server';

type Client = Awaited<ReturnType<typeof createClient>>;
export type Member = { id: string; name: string; first: string; avatar: string | null; role: string };

export async function loadMembers(supabase: Client, groupId: string): Promise<Member[]> {
  const { data } = await supabase.from('group_members').select('user_id, role, profiles(display_name, avatar_url)').eq('group_id', groupId);
  return (data ?? []).map((m: any) => {
    const name = (m.profiles?.display_name as string) || '—';
    return { id: m.user_id, name, first: name.split(' ')[0], avatar: m.profiles?.avatar_url ?? null, role: m.role };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

// Entries for a set of people between two dates, with each reference already formatted.
export async function loadEntries(supabase: Client, ids: string[], from: string, to: string, version: 'TB' | 'KJV') {
  const [{ data }, books] = await Promise.all([
    supabase.from('reading_entries')
      .select('user_id, read_date, book_code, chapter_from, chapter_to, verse_from, verse_to, created_at')
      .in('user_id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000'])
      .gte('read_date', from).lte('read_date', to)
      .order('read_date', { ascending: false }).order('created_at', { ascending: true }),
    getBooks(supabase),
  ]);
  const map = new Map(books.map((b) => [b.code, b]));
  const ord = (c: string) => map.get(c)?.ord ?? 0;
  return ((data ?? []) as Entry[])
    .sort((a, b) => b.read_date.localeCompare(a.read_date) || a.created_at.localeCompare(b.created_at) || ord(a.book_code) - ord(b.book_code))
    .map((e) => ({ ...e, ref: formatRef(e, map, version), chapters: e.chapter_to - e.chapter_from + 1 }));
}
export type RichEntry = Awaited<ReturnType<typeof loadEntries>>[number];

// Group entries by person+day: { refs, last time }.
export function byPersonDay(entries: RichEntry[]) {
  const out = new Map<string, { user: string; day: string; refs: string[]; time: string }>();
  for (const e of entries) {
    const k = e.user_id + '|' + e.read_date;
    const row = out.get(k) ?? { user: e.user_id, day: e.read_date, refs: [], time: e.created_at };
    row.refs.push(e.ref);
    if (e.created_at > row.time) row.time = e.created_at;
    out.set(k, row);
  }
  return out;
}
