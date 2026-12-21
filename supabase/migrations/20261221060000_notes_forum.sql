-- Notes & forum: admins can see what they hid (so they can unhide it), and edits bump updated_at.

drop policy if exists reflections_select on public.reflections;
create policy reflections_select on public.reflections for select to authenticated
  using (
    user_id = (select auth.uid())
    or (group_id is not null and hidden_by is null and public.is_group_member(group_id))
    or (group_id is not null and public.is_group_admin(group_id))
  );

drop policy if exists comments_select on public.comments;
create policy comments_select on public.comments for select to authenticated
  using (
    (public.can_see_reflection(reflection_id) and (hidden_by is null or user_id = (select auth.uid())))
    or public.is_group_admin((select r.group_id from public.reflections r where r.id = reflection_id))
  );

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.body is distinct from old.body or new.group_id is distinct from old.group_id then
    new.updated_at := now();
  end if;
  return new;
end $$;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;

drop trigger if exists reflections_touch on public.reflections;
create trigger reflections_touch before update on public.reflections
  for each row execute function public.touch_updated_at();
