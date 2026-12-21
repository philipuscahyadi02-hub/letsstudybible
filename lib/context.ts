import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Lang } from '@/lib/i18n';

export type Profile = {
  id: string; display_name: string; avatar_url: string | null;
  app_language: Lang; bible_version: 'TB' | 'KJV'; reminders_on: Record<string, boolean>;
};
export type Group = { id: string; name: string; invite_code: string; role: 'owner' | 'co_admin' | 'member' };
export type Book = { code: string; ord: number; name_tb: string; name_kjv: string; aliases: string[]; chapter_count: number };

export const GROUP_COOKIE = 'lsb_group';

// Loads the signed-in user, profile, groups and active group for any app page.
export async function getContext(opts: { requireGroup?: boolean } = { requireGroup: true }) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) redirect('/login');

  const [{ data: profile }, { data: memberships }] = await Promise.all([
    supabase.from('profiles').select('id, display_name, avatar_url, app_language, bible_version, reminders_on').eq('id', userId).single(),
    supabase.from('group_members').select('role, groups(id, name, invite_code)').eq('user_id', userId).order('joined_at'),
  ]);

  const groups: Group[] = (memberships ?? [])
    .filter((m: any) => m.groups)
    .map((m: any) => ({ id: m.groups.id, name: m.groups.name, invite_code: m.groups.invite_code, role: m.role }));

  if (opts.requireGroup && groups.length === 0) redirect('/welcome');

  const store = await cookies();
  const wanted = store.get(GROUP_COOKIE)?.value;
  const group = groups.find((g) => g.id === wanted) ?? groups[0] ?? null;

  return { supabase, userId, profile: profile as Profile, groups, group, lang: ((profile?.app_language ?? 'en') as Lang) };
}

export async function getBooks(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Book[]> {
  const { data } = await supabase.from('books').select('code, ord, name_tb, name_kjv, aliases, chapter_count').order('ord');
  return (data ?? []) as Book[];
}

export function bookName(b: Pick<Book, 'name_tb' | 'name_kjv'> | undefined, version: 'TB' | 'KJV') {
  if (!b) return '';
  return version === 'KJV' ? b.name_kjv : b.name_tb;
}

export type Entry = { user_id: string; read_date: string; book_code: string; chapter_from: number; chapter_to: number; verse_from: number | null; verse_to: number | null; created_at: string };

export function formatRef(e: Pick<Entry, 'book_code' | 'chapter_from' | 'chapter_to' | 'verse_from' | 'verse_to'>, books: Map<string, Book>, version: 'TB' | 'KJV') {
  const name = bookName(books.get(e.book_code), version);
  if (e.verse_from) return `${name} ${e.chapter_from}:${e.verse_from}${e.verse_to ? '–' + e.verse_to : ''}`;
  return `${name} ${e.chapter_from === e.chapter_to ? e.chapter_from : `${e.chapter_from}–${e.chapter_to}`}`;
}

// Tier thresholds that apply to a month: the latest rule set effective on or before it.
export function tiersFor(rules: { effective_month: string; tier: string; min_days: number | null }[], month: string, monthDays: number) {
  const applicable = rules.filter((r) => r.effective_month <= month);
  const latest = applicable.reduce((a, r) => (r.effective_month > a ? r.effective_month : a), '');
  const pick = (tier: string, fallback: number | null) => {
    const r = applicable.find((x) => x.effective_month === latest && x.tier === tier);
    const v = r ? r.min_days : fallback;
    return v ?? monthDays;
  };
  return [
    { tier: 'good_job' as const, need: pick('good_job', 20) },
    { tier: 'great' as const, need: pick('great', 25) },
    { tier: 'excellent' as const, need: pick('excellent', null) },
  ];
}
