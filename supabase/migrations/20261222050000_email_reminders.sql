-- Email reminders after 3, 7 and 30 days without reading.
-- A "stretch" starts the day after the last reading (or the day the member joined, if they never read).
-- Each member gets at most one email per threshold per stretch, and only the highest threshold due,
-- so someone away for 8 days gets the 7-day email, never the 3-day one after it.

create extension if not exists pg_net;

create or replace function public.reminder_candidates()
returns table (
  user_id uuid, email text, display_name text, lang text, threshold int, stretch_start date,
  last_read date, next_ref text, group_name text
)
language sql stable security definer set search_path = '' as $$
  with today as (select public.jakarta_today() as d),
  members as (
    select p.id, u.email, p.display_name, p.app_language, p.bible_version, p.reminders_on,
           (p.created_at at time zone 'Asia/Jakarta')::date as joined
    from public.profiles p
    join auth.users u on u.id = p.id
    where u.email is not null
      and u.email not like '%@demo.letsstudybible'
      and exists (select 1 from public.group_members gm join public.groups g on g.id = gm.group_id
                  where gm.user_id = p.id and g.deleted_at is null)
  ),
  last as (
    select m.*, (select max(r.read_date) from public.reading_entries r where r.user_id = m.id) as last_read
    from members m
  ),
  due as (
    select l.*, coalesce(l.last_read + 1, l.joined) as stretch,
           (select d from today) - coalesce(l.last_read, l.joined) as idle
    from last l
  ),
  pick as (
    select d.*,
      (select max(t) from unnest(array[3, 7, 30]) t
        where t <= d.idle and coalesce((d.reminders_on ->> ('r' || t))::boolean, true)) as threshold
    from due d
  )
  select p.id, p.email, p.display_name, p.app_language, p.threshold, p.stretch, p.last_read,
    -- the chapter after their last one, in their Bible version
    (select case when e.chapter_to < b.chapter_count
                 then (case when p.bible_version = 'KJV' then b.name_kjv else b.name_tb end) || ' ' || (e.chapter_to + 1)
                 else (select case when p.bible_version = 'KJV' then nb.name_kjv else nb.name_tb end || ' 1'
                       from public.books nb where nb.ord = b.ord % 66 + 1) end
       from public.reading_entries e join public.books b on b.code = e.book_code
      where e.user_id = p.id and e.verse_from is null
      order by e.read_date desc, e.created_at desc, b.ord desc, e.chapter_to desc limit 1),
    (select g.name from public.group_members gm join public.groups g on g.id = gm.group_id
      where gm.user_id = p.id and g.deleted_at is null order by gm.joined_at limit 1)
  from pick p
  where p.threshold is not null
    and not exists (select 1 from public.reminder_log rl
                    where rl.user_id = p.id and rl.stretch_start = p.stretch and rl.threshold >= p.threshold);
$$;

-- Token the scheduled job sends to the edge function; kept in Vault, checked here.
create or replace function public.reminder_token_ok(token text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'reminders_cron_token' and decrypted_secret = token);
$$;

revoke execute on function public.reminder_candidates() from public, anon, authenticated;
revoke execute on function public.reminder_token_ok(text) from public, anon, authenticated;
grant execute on function public.reminder_candidates() to service_role;
grant execute on function public.reminder_token_ok(text) to service_role;
grant select, insert on public.reminder_log to service_role;
