import { getContext, getBooks } from '@/lib/context';
import { todayJakarta, addDays } from '@/lib/dates';
import LogForm, { type Existing } from './LogForm';

// /log            → log new chapters (today by default)
// /log?date=YYYY-MM-DD → edit or delete that day's reading (today or up to 2 days back)
export default async function LogPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { supabase, userId, profile, lang } = await getContext();
  const { date } = await searchParams;
  const today = todayJakarta();
  const editable = [today, addDays(today, -1), addDays(today, -2)];
  const editDate = date && editable.includes(date) ? date : null;

  const books = await getBooks(supabase);
  const [{ data: last }, { data: existing }] = await Promise.all([
    supabase.from('reading_entries').select('book_code, chapter_to').eq('user_id', userId)
      .order('read_date', { ascending: false }).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    editDate
      ? supabase.from('reading_entries').select('id, book_code, chapter_from, chapter_to, verse_from, verse_to').eq('user_id', userId).eq('read_date', editDate).order('created_at')
      : Promise.resolve({ data: null }),
  ]);

  return (
    <LogForm
      books={books} lang={lang} version={profile.bible_version} today={today} last={last ?? null}
      editDate={editDate} existing={(existing ?? []) as Existing[]}
    />
  );
}
