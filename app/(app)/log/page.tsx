import { getContext, getBooks } from '@/lib/context';
import { todayJakarta } from '@/lib/dates';
import LogForm from './LogForm';

export default async function LogPage() {
  const { supabase, userId, profile, lang } = await getContext();
  const books = await getBooks(supabase);
  const { data: last } = await supabase.from('reading_entries')
    .select('book_code, chapter_to').eq('user_id', userId)
    .order('read_date', { ascending: false }).order('created_at', { ascending: false }).limit(1).maybeSingle();
  return <LogForm books={books} lang={lang} version={profile.bible_version} today={todayJakarta()} last={last ?? null} />;
}
