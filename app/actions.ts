'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { GROUP_COOKIE } from '@/lib/context';
import { FLOW_COOKIE } from '@/lib/flow';

const YEAR = 60 * 60 * 24 * 365;

export async function setActiveGroup(groupId: string) {
  (await cookies()).set(GROUP_COOKIE, groupId, { path: '/', maxAge: YEAR, sameSite: 'lax' });
  revalidatePath('/', 'layout');
}

export async function createGroup(_: unknown, form: FormData) {
  const name = String(form.get('name') ?? '').trim();
  if (!name) return { error: 'name' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_group', { group_name: name });
  if (error || !data) return { error: error?.message ?? 'failed' };
  await setActiveGroup((data as { id: string }).id);
  redirect('/group?created=1');
}

export async function joinGroup(_: unknown, form: FormData) {
  const code = String(form.get('code') ?? '').trim();
  if (!code) return { error: 'code' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('join_group', { code });
  if (error || !data) return { error: error?.message ?? 'failed' };
  await setActiveGroup(data as string);
  redirect('/board');
}

export async function groupAction(kind: 'reset' | 'remove' | 'role' | 'owner' | 'leave', groupId: string, userId?: string, role?: string) {
  const supabase = await createClient();
  let res;
  if (kind === 'reset') res = await supabase.rpc('reset_invite_code', { gid: groupId });
  else if (kind === 'remove') res = await supabase.rpc('remove_member', { gid: groupId, uid: userId });
  else if (kind === 'role') res = await supabase.rpc('set_member_role', { gid: groupId, uid: userId, new_role: role });
  else if (kind === 'owner') res = await supabase.rpc('transfer_ownership', { gid: groupId, uid: userId });
  else res = await supabase.rpc('leave_group', { gid: groupId });
  if (res.error) return { error: res.error.message };
  if (kind === 'leave') {
    (await cookies()).delete(GROUP_COOKIE);
    redirect('/');
  }
  revalidatePath('/group');
  return { ok: true };
}

export async function updateProfile(patch: { display_name?: string; app_language?: 'en' | 'id'; bible_version?: 'TB' | 'KJV' }) {
  const supabase = await createClient();
  const { data: c } = await supabase.auth.getClaims();
  const uid = c?.claims?.sub;
  if (!uid) return { error: 'signed out' };
  const { error } = await supabase.from('profiles').update(patch).eq('id', uid);
  if (error) return { error: error.message };
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function setTheme(theme: 'system' | 'light' | 'dark') {
  const store = await cookies();
  if (theme === 'system') store.delete('lsb_theme');
  else store.set('lsb_theme', theme, { path: '/', maxAge: YEAR, sameSite: 'lax' });
  revalidatePath('/', 'layout');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

export async function setFlow(flow: 'classic' | 'a' | 'b') {
  const store = await cookies();
  if (flow === 'classic') store.delete(FLOW_COOKIE);
  else store.set(FLOW_COOKIE, flow, { path: '/', maxAge: YEAR, sameSite: 'lax' });
  revalidatePath('/', 'layout');
}
