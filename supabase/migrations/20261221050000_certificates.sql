-- Draft certificates for one group and month from reading data and the group's tier rules.
-- Drafts are recalculated on each run; published certificates are never touched.
create or replace function public.compute_certificates(gid uuid, m date) returns int
language plpgsql security definer set search_path = '' as $$
declare
  month_start date := date_trunc('month', m)::date;
  month_end date := (date_trunc('month', m) + interval '1 month - 1 day')::date;
  month_days int := extract(day from (date_trunc('month', m) + interval '1 month - 1 day'))::int;
  rule_month date;
  need_good int; need_great int; need_exc int;
  n int;
begin
  select max(effective_month) into rule_month from public.tier_rules where group_id = gid and effective_month <= month_start;
  if rule_month is null then select min(effective_month) into rule_month from public.tier_rules where group_id = gid; end if;
  select coalesce(max(min_days) filter (where tier = 'good_job'), 20),
         coalesce(max(min_days) filter (where tier = 'great'), 25),
         coalesce(max(min_days) filter (where tier = 'excellent'), month_days)
    into need_good, need_great, need_exc
    from public.tier_rules where group_id = gid and effective_month = rule_month;
  need_exc := least(need_exc, month_days);

  with stats as (
    select gm.user_id,
           count(distinct re.read_date)::int as days_read,
           coalesce(sum(re.chapter_to - re.chapter_from + 1), 0)::int as chapters_read
    from public.group_members gm
    left join public.reading_entries re on re.user_id = gm.user_id and re.read_date between month_start and month_end
    where gm.group_id = gid
    group by gm.user_id
  ), tiered as (
    select user_id, days_read, chapters_read,
           case when days_read >= need_exc then 'excellent'
                when days_read >= need_great then 'great'
                when days_read >= need_good then 'good_job' end as tier
    from stats
  ), upserted as (
    insert into public.certificates (group_id, user_id, month, tier, days_read, chapters_read, status)
    select gid, user_id, month_start, tier, days_read, chapters_read, 'draft' from tiered where tier is not null
    on conflict (group_id, user_id, month) do update
      set tier = excluded.tier, days_read = excluded.days_read, chapters_read = excluded.chapters_read
      where public.certificates.status = 'draft' and public.certificates.override_reason is null
    returning 1
  )
  select count(*) into n from upserted;

  -- Drafts for people who no longer qualify are removed (unless an admin overrode them).
  delete from public.certificates c
   where c.group_id = gid and c.month = month_start and c.status = 'draft' and c.override_reason is null
     and not exists (
       select 1 from public.reading_entries re
       where re.user_id = c.user_id and re.read_date between month_start and month_end
       group by re.user_id having count(distinct re.read_date) >= need_good);
  return n;
end $$;

-- Admin-facing: generate drafts for a month that has started.
create or replace function public.generate_certificates(gid uuid, m date) returns int
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_group_admin(gid) then raise exception 'admins only'; end if;
  if date_trunc('month', m)::date > date_trunc('month', public.jakarta_today())::date then raise exception 'month has not started'; end if;
  return public.compute_certificates(gid, m);
end $$;

create or replace function public.publish_certificates(gid uuid, m date) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.is_group_admin(gid) then raise exception 'admins only'; end if;
  update public.certificates set status = 'published', published_at = now()
   where group_id = gid and month = date_trunc('month', m)::date and status = 'draft';
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.override_certificate(cert uuid, new_tier text, reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  select group_id into gid from public.certificates where id = cert;
  if gid is null or not public.is_group_admin(gid) then raise exception 'admins only'; end if;
  if new_tier not in ('good_job', 'great', 'excellent') then raise exception 'invalid tier'; end if;
  if coalesce(btrim(reason), '') = '' then raise exception 'reason required'; end if;
  update public.certificates set tier = new_tier, override_reason = btrim(reason) where id = cert;
end $$;

-- Scheduled: on the 3rd of each month, draft last month's certificates for every group.
create or replace function public.draft_all_certificates() returns void
language plpgsql security definer set search_path = '' as $$
declare g record; last_month date := (date_trunc('month', public.jakarta_today()) - interval '1 month')::date;
begin
  for g in select id from public.groups where deleted_at is null loop
    perform public.compute_certificates(g.id, last_month);
  end loop;
end $$;

revoke execute on function public.compute_certificates(uuid, date) from public, anon, authenticated;
revoke execute on function public.draft_all_certificates() from public, anon, authenticated;
revoke execute on function public.generate_certificates(uuid, date), public.publish_certificates(uuid, date), public.override_certificate(uuid, text, text) from public, anon;
grant execute on function public.generate_certificates(uuid, date), public.publish_certificates(uuid, date), public.override_certificate(uuid, text, text) to authenticated;

-- Members of a group can see each other's published certificates (celebration); admins see drafts.
drop policy if exists certificates_select on public.certificates;
create policy certificates_select on public.certificates for select to authenticated
  using ((status = 'published' and public.is_group_member(group_id)) or public.is_group_admin(group_id));

create extension if not exists pg_cron;
select cron.schedule('draft-certificates', '5 17 2 * *', $$select public.draft_all_certificates()$$);
