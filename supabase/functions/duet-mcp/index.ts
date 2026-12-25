// Read-only MCP server so Claude (Duet) can read Let's Study Bible activity and send updates.
// Add it in Claude as a custom connector with the URL:
//   https://<project>.supabase.co/functions/v1/duet-mcp/<MCP_TOKEN>
// Secrets (Supabase → Edge Functions → Secrets):
//   MCP_TOKEN     required, 32+ random characters. Without it every request is refused.
//   MCP_OWNER_ID  required, the profile id whose groups are in scope.
//   MCP_SCOPE     optional: "mine" (default) = only groups MCP_OWNER_ID belongs to; "all" = every group.
// Deploy with verify_jwt off (the token above is the auth), like send-reminders.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handleMcp, json, sameSecret, tokensFrom, type Loaded } from './mcp.ts';
import { todayJakarta, addDays, type Group, type Member, type Profile, type Entry, type Book, type ReminderLog, type Post, type Comment, type Reaction } from './report.ts';

const TOKEN = Deno.env.get('MCP_TOKEN') ?? '';
const OWNER = Deno.env.get('MCP_OWNER_ID') ?? '';
const SCOPE: 'mine' | 'all' = Deno.env.get('MCP_SCOPE') === 'all' ? 'all' : 'mine';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

// PostgREST returns at most 1000 rows per request, so page through.
// deno-lint-ignore no-explicit-any
async function all<T>(build: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000 || out.length >= 50000) return out;
  }
}

async function load(): Promise<Loaded> {
  const today = todayJakarta();
  const [groupsAll, membersAll, profilesAll, books] = await Promise.all([
    all<Group & { deleted_at: string | null }>((a, b) => db.from('groups').select('id, name, created_at, deleted_at').order('created_at').range(a, b)),
    all<Member>((a, b) => db.from('group_members').select('group_id, user_id, role, joined_at').order('joined_at').range(a, b)),
    all<Profile & { bible_version: 'TB' | 'KJV' }>((a, b) => db.from('profiles').select('id, display_name, created_at, reminders_on, bible_version').order('created_at').range(a, b)),
    all<Book>((a, b) => db.from('books').select('code, ord, name_tb, name_kjv, chapter_count').order('ord').range(a, b)),
  ]);

  const live = new Set(groupsAll.filter((g) => !g.deleted_at).map((g) => g.id));
  const allMembers = membersAll.filter((m) => live.has(m.group_id));
  const mine = new Set(allMembers.filter((m) => m.user_id === OWNER).map((m) => m.group_id));
  const groups = groupsAll.filter((g) => live.has(g.id) && (SCOPE === 'all' || mine.has(g.id)));
  const inScope = new Set(groups.map((g) => g.id));
  const members = allMembers.filter((m) => inScope.has(m.group_id));
  const users = [...new Set(members.map((m) => m.user_id))];

  const since = addDays(today, -400);
  const gids = [...inScope];
  const forumSince = new Date(Date.now() - 15 * 86400000).toISOString(); // forum tools look back at most 14 days
  const [entries, reminders, posts, comments, reactions] = users.length
    ? await Promise.all([
      all<Entry>((a, b) => db.from('reading_entries').select('user_id, read_date, book_code, chapter_from, chapter_to, verse_from, created_at').in('user_id', users).gte('read_date', since).order('read_date').range(a, b)),
      all<ReminderLog>((a, b) => db.from('reminder_log').select('user_id, threshold, sent_at').in('user_id', users).order('sent_at').range(a, b)),
      // Only posts shared to a group in scope; private notes (group_id null) are never read.
      all<Post>((a, b) => db.from('reflections').select('id, group_id, user_id, body, hidden_by, created_at, updated_at').in('group_id', gids).order('created_at').range(a, b)),
      all<Comment & { reflections?: unknown }>((a, b) => db.from('comments').select('id, reflection_id, user_id, body, hidden_by, created_at, reflections!inner(group_id)').in('reflections.group_id', gids).gte('created_at', forumSince).order('created_at').range(a, b)),
      all<Reaction & { reflections?: unknown }>((a, b) => db.from('reactions').select('reflection_id, user_id, created_at, reflections!inner(group_id)').in('reflections.group_id', gids).order('created_at').range(a, b)),
    ])
    : [[], [], [], [], []];

  const owner = profilesAll.find((p) => p.id === OWNER);
  return {
    today, groups, members, entries, books, reminders, owner: OWNER,
    posts: posts as Post[],
    comments: (comments as (Comment & { reflections?: unknown })[]).map(({ reflections: _r, ...c }) => c),
    reactions: (reactions as (Reaction & { reflections?: unknown })[]).map(({ reflections: _r, ...r }) => r),
    profiles: profilesAll.filter((p) => users.includes(p.id)),
    version: owner?.bible_version ?? 'TB',
    allProfiles: profilesAll, allMembers, scope: SCOPE,
  };
}

Deno.serve(async (req) => {
  // Fail closed: no token configured (or a weak one) means nobody gets in.
  if (TOKEN.length < 32 || !OWNER) return json({ error: 'not_configured' }, 503);
  if (!tokensFrom(req).some((t) => sameSecret(t, TOKEN))) return json({ error: 'unauthorized' }, 401);
  return handleMcp(req, load);
});
