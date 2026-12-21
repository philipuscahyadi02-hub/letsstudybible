-- letsstudybible: core multi-tenant schema
-- Personal data belongs to a user; group data carries group_id and is reached through group_members.

create or replace function public.jakarta_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Jakarta')::date
$$;

create or replace function public.new_invite_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 6)
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  avatar_url text,
  app_language text not null default 'en' check (app_language in ('en', 'id')),
  bible_version text not null default 'TB' check (bible_version in ('TB', 'KJV')),
  reminders_on jsonb not null default '{"r3": true, "r7": true, "r30": true}',
  is_platform_owner boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  invite_code text not null unique default public.new_invite_code(),
  member_limit int not null default 100 check (member_limit between 2 and 100),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'co_admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id);
create unique index group_members_one_owner on public.group_members (group_id) where role = 'owner';

create table public.books (
  code text primary key,
  ord int not null unique,
  name_tb text not null,
  name_kjv text not null,
  aliases text[] not null default '{}',
  testament text not null check (testament in ('OT', 'NT')),
  chapter_count int not null check (chapter_count > 0),
  verse_counts int[]
);

create table public.reading_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  read_date date not null,
  book_code text not null references public.books (code),
  chapter_from int not null check (chapter_from >= 1),
  verse_from int check (verse_from >= 1),
  chapter_to int not null,
  verse_to int check (verse_to >= 1),
  created_at timestamptz not null default now(),
  check (chapter_to >= chapter_from),
  check (verse_to is null or verse_from is not null)
);
create index reading_entries_user_date_idx on public.reading_entries (user_id, read_date);
create index reading_entries_date_idx on public.reading_entries (read_date);
create index reading_entries_book_idx on public.reading_entries (book_code);

create table public.reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  group_id uuid references public.groups (id) on delete cascade,
  read_date date,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  hidden_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reflections_user_idx on public.reflections (user_id, created_at desc);
create index reflections_group_idx on public.reflections (group_id, created_at desc) where group_id is not null;
create index reflections_hidden_by_idx on public.reflections (hidden_by);

create table public.reactions (
  reflection_id uuid not null references public.reflections (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null default 'amen' check (kind in ('amen')),
  created_at timestamptz not null default now(),
  primary key (reflection_id, user_id, kind)
);
create index reactions_user_idx on public.reactions (user_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  reflection_id uuid not null references public.reflections (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  hidden_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index comments_reflection_idx on public.comments (reflection_id, created_at);
create index comments_user_idx on public.comments (user_id);
create index comments_hidden_by_idx on public.comments (hidden_by);

create table public.tier_rules (
  group_id uuid not null references public.groups (id) on delete cascade,
  effective_month date not null check (extract(day from effective_month) = 1),
  tier text not null check (tier in ('good_job', 'great', 'excellent')),
  min_days int check (min_days between 1 and 31),
  primary key (group_id, effective_month, tier)
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  tier text not null check (tier in ('good_job', 'great', 'excellent')),
  days_read int not null,
  chapters_read int not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  override_reason text,
  file_path text,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique (group_id, user_id, month)
);
create index certificates_user_idx on public.certificates (user_id);

create table public.reminder_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  threshold int not null check (threshold in (3, 7, 30)),
  stretch_start date not null,
  sent_at timestamptz not null default now(),
  unique (user_id, threshold, stretch_start)
);

create index groups_created_by_idx on public.groups (created_by);

create or replace function public.group_role(gid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select gm.role from public.group_members gm
  join public.groups g on g.id = gm.group_id and g.deleted_at is null
  where gm.group_id = gid and gm.user_id = auth.uid()
$$;

create or replace function public.is_group_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.group_role(gid) is not null
$$;

create or replace function public.is_group_admin(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.group_role(gid) in ('owner', 'co_admin'), false)
$$;

create or replace function public.shares_group(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members a
    join public.group_members b on b.group_id = a.group_id
    join public.groups g on g.id = a.group_id and g.deleted_at is null
    where a.user_id = auth.uid() and b.user_id = other
  )
$$;

create or replace function public.can_see_reflection(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.reflections r
    where r.id = rid and r.group_id is not null and r.hidden_by is null
      and public.is_group_member(r.group_id)
  )
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1), ''), 60),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.create_group(group_name text) returns public.groups
language plpgsql security definer set search_path = '' as $$
declare g public.groups; m date := date_trunc('month', public.jakarta_today())::date;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.groups (name, created_by) values (btrim(group_name), auth.uid()) returning * into g;
  insert into public.group_members (group_id, user_id, role) values (g.id, auth.uid(), 'owner');
  insert into public.tier_rules (group_id, effective_month, tier, min_days) values
    (g.id, m, 'good_job', 20), (g.id, m, 'great', 25), (g.id, m, 'excellent', null);
  return g;
end $$;

create or replace function public.join_group(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g public.groups; n int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into g from public.groups where invite_code = upper(btrim(code)) and deleted_at is null;
  if g.id is null then raise exception 'invalid invite code'; end if;
  if exists (select 1 from public.group_members where group_id = g.id and user_id = auth.uid()) then return g.id; end if;
  select count(*) into n from public.group_members where group_id = g.id;
  if n >= g.member_limit then raise exception 'group is full'; end if;
  insert into public.group_members (group_id, user_id, role) values (g.id, auth.uid(), 'member');
  return g.id;
end $$;

create or replace function public.leave_group(gid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.group_role(gid) = 'owner' then raise exception 'transfer ownership before leaving'; end if;
  delete from public.group_members where group_id = gid and user_id = auth.uid();
end $$;

create or replace function public.remove_member(gid uuid, uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare target text;
begin
  if not public.is_group_admin(gid) then raise exception 'admins only'; end if;
  select role into target from public.group_members where group_id = gid and user_id = uid;
  if target = 'owner' then raise exception 'cannot remove the owner'; end if;
  if target = 'co_admin' and public.group_role(gid) <> 'owner' then raise exception 'only the owner can remove a co-admin'; end if;
  delete from public.group_members where group_id = gid and user_id = uid;
end $$;

create or replace function public.set_member_role(gid uuid, uid uuid, new_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.group_role(gid), '') <> 'owner' then raise exception 'owner only'; end if;
  if new_role not in ('co_admin', 'member') then raise exception 'role must be co_admin or member'; end if;
  update public.group_members set role = new_role where group_id = gid and user_id = uid and role <> 'owner';
end $$;

create or replace function public.transfer_ownership(gid uuid, uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.group_role(gid), '') <> 'owner' then raise exception 'owner only'; end if;
  if not exists (select 1 from public.group_members where group_id = gid and user_id = uid) then raise exception 'not a member'; end if;
  update public.group_members set role = 'co_admin' where group_id = gid and user_id = auth.uid();
  update public.group_members set role = 'owner' where group_id = gid and user_id = uid;
end $$;

create or replace function public.reset_invite_code(gid uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if not public.is_group_admin(gid) then raise exception 'admins only'; end if;
  update public.groups set invite_code = public.new_invite_code() where id = gid returning invite_code into c;
  return c;
end $$;

create or replace function public.delete_group(gid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.group_role(gid), '') <> 'owner' then raise exception 'owner only'; end if;
  update public.groups set deleted_at = now() where id = gid;
end $$;

create or replace function public.set_hidden(kind text, item uuid, hide boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if kind = 'reflection' then
    select group_id into gid from public.reflections where id = item;
  elsif kind = 'comment' then
    select r.group_id into gid from public.comments c join public.reflections r on r.id = c.reflection_id where c.id = item;
  else raise exception 'kind must be reflection or comment'; end if;
  if gid is null or not (public.is_group_admin(gid) or exists (select 1 from public.profiles where id = auth.uid() and is_platform_owner)) then
    raise exception 'admins only';
  end if;
  if kind = 'reflection' then
    update public.reflections set hidden_by = case when hide then auth.uid() end where id = item;
  else
    update public.comments set hidden_by = case when hide then auth.uid() end where id = item;
  end if;
end $$;

create view public.monthly_summary with (security_invoker = true) as
  select user_id,
         date_trunc('month', read_date)::date as month,
         count(distinct read_date)::int as days_read,
         sum(chapter_to - chapter_from + 1)::int as chapters_read
  from public.reading_entries
  group by user_id, date_trunc('month', read_date);

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.books enable row level security;
alter table public.reading_entries enable row level security;
alter table public.reflections enable row level security;
alter table public.reactions enable row level security;
alter table public.comments enable row level security;
alter table public.tier_rules enable row level security;
alter table public.certificates enable row level security;
alter table public.reminder_log enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_group(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, update, delete on public.profiles from authenticated, anon;
grant update (display_name, avatar_url, app_language, bible_version, reminders_on) on public.profiles to authenticated;

create policy groups_select on public.groups for select to authenticated
  using (deleted_at is null and public.is_group_member(id));
create policy groups_update on public.groups for update to authenticated
  using (public.is_group_admin(id)) with check (public.is_group_admin(id));
revoke insert, update, delete on public.groups from authenticated, anon;
grant update (name) on public.groups to authenticated;

create policy group_members_select on public.group_members for select to authenticated
  using (public.is_group_member(group_id));
revoke insert, update, delete on public.group_members from authenticated, anon;

create policy books_select on public.books for select to anon, authenticated using (true);
revoke insert, update, delete on public.books from authenticated, anon;

create policy reading_select on public.reading_entries for select to authenticated
  using (user_id = (select auth.uid()) or public.shares_group(user_id));
create policy reading_insert on public.reading_entries for insert to authenticated
  with check (user_id = (select auth.uid()) and read_date between public.jakarta_today() - 2 and public.jakarta_today());
create policy reading_update on public.reading_entries for update to authenticated
  using (user_id = (select auth.uid()) and read_date between public.jakarta_today() - 2 and public.jakarta_today())
  with check (user_id = (select auth.uid()) and read_date between public.jakarta_today() - 2 and public.jakarta_today());
create policy reading_delete on public.reading_entries for delete to authenticated
  using (user_id = (select auth.uid()) and read_date between public.jakarta_today() - 2 and public.jakarta_today());
revoke all on public.reading_entries from anon;

create policy reflections_select on public.reflections for select to authenticated
  using (user_id = (select auth.uid()) or (group_id is not null and hidden_by is null and public.is_group_member(group_id)));
create policy reflections_insert on public.reflections for insert to authenticated
  with check (user_id = (select auth.uid()) and (group_id is null or public.is_group_member(group_id)));
create policy reflections_update on public.reflections for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (group_id is null or public.is_group_member(group_id)));
create policy reflections_delete on public.reflections for delete to authenticated
  using (user_id = (select auth.uid()));
revoke update on public.reflections from authenticated, anon;
grant update (body, group_id, read_date, updated_at) on public.reflections to authenticated;
revoke all on public.reflections from anon;

create policy reactions_select on public.reactions for select to authenticated
  using (public.can_see_reflection(reflection_id));
create policy reactions_insert on public.reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_see_reflection(reflection_id));
create policy reactions_delete on public.reactions for delete to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.reactions from anon;

create policy comments_select on public.comments for select to authenticated
  using (public.can_see_reflection(reflection_id) and (hidden_by is null or user_id = (select auth.uid())));
create policy comments_insert on public.comments for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_see_reflection(reflection_id));
create policy comments_delete on public.comments for delete to authenticated
  using (user_id = (select auth.uid()));
revoke update on public.comments from authenticated, anon;
revoke all on public.comments from anon;

create policy tier_rules_select on public.tier_rules for select to authenticated
  using (public.is_group_member(group_id));
create policy tier_rules_insert on public.tier_rules for insert to authenticated
  with check (public.is_group_admin(group_id));
create policy tier_rules_update on public.tier_rules for update to authenticated
  using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));
create policy tier_rules_delete on public.tier_rules for delete to authenticated
  using (public.is_group_admin(group_id));
revoke all on public.tier_rules from anon;

create policy certificates_select on public.certificates for select to authenticated
  using ((user_id = (select auth.uid()) and status = 'published') or public.is_group_admin(group_id));
create policy certificates_update on public.certificates for update to authenticated
  using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));
revoke insert, update, delete on public.certificates from authenticated, anon;
grant update (tier, status, override_reason, published_at) on public.certificates to authenticated;
revoke all on public.certificates from anon;

revoke all on public.reminder_log from authenticated, anon;
revoke all on public.monthly_summary from anon;
revoke all on public.groups from anon;
revoke all on public.group_members from anon;
revoke all on public.profiles from anon;

revoke execute on all functions in schema public from anon, public;
grant execute on function public.jakarta_today(), public.group_role(uuid), public.is_group_member(uuid),
  public.is_group_admin(uuid), public.shares_group(uuid), public.can_see_reflection(uuid),
  public.create_group(text), public.join_group(text), public.leave_group(uuid), public.remove_member(uuid, uuid),
  public.set_member_role(uuid, uuid, text), public.transfer_ownership(uuid, uuid), public.reset_invite_code(uuid),
  public.delete_group(uuid), public.set_hidden(text, uuid, boolean) to authenticated;

