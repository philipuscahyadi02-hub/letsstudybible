revoke execute on function public.handle_new_user() from authenticated, anon, public;
revoke execute on function public.new_invite_code() from authenticated, anon, public;
comment on function public.create_group(text) is 'Intended RPC: creates a group with the caller as owner.';
comment on function public.join_group(text) is 'Intended RPC: joins a group by invite code.';
