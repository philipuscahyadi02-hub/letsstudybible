'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub as string | undefined;
  if (!uid) redirect('/login');
  return { supabase, uid };
}

const refresh = (id?: string) => {
  revalidatePath('/notes');
  if (id) revalidatePath(`/notes/${id}`);
};

export async function saveNote(_: unknown, form: FormData) {
  const { supabase, uid } = await client();
  const id = String(form.get('id') ?? '') || null;
  const body = String(form.get('body') ?? '').trim();
  const share = form.get('share') === 'on';
  const groupId = share ? String(form.get('group_id') ?? '') || null : null;
  const readDate = String(form.get('read_date') ?? '') || null;
  if (!body) return { error: 'empty' };
  if (body.length > 4000) return { error: 'long' };

  let noteId = id;
  if (id) {
    const { error } = await supabase.from('reflections').update({ body, group_id: groupId }).eq('id', id).eq('user_id', uid);
    if (error) return { error: error.message };
  } else {
    const { data, error } = await supabase.from('reflections')
      .insert({ user_id: uid, body, group_id: groupId, read_date: readDate }).select('id').single();
    if (error || !data) return { error: error?.message ?? 'failed' };
    noteId = data.id;
  }
  refresh(noteId ?? undefined);
  redirect(groupId ? `/notes/${noteId}?posted=1` : `/notes?tab=mine&saved=1`);
}

export async function deleteNote(id: string) {
  const { supabase, uid } = await client();
  const { error } = await supabase.from('reflections').delete().eq('id', id).eq('user_id', uid);
  if (error) return { error: error.message };
  refresh();
  redirect('/notes?deleted=1');
}

export async function toggleAmen(id: string, on: boolean) {
  const { supabase, uid } = await client();
  const res = on
    ? await supabase.from('reactions').upsert({ reflection_id: id, user_id: uid, kind: 'amen' }, { ignoreDuplicates: true })
    : await supabase.from('reactions').delete().eq('reflection_id', id).eq('user_id', uid);
  if (res.error) return { error: res.error.message };
  refresh(id);
  return { ok: true };
}

export async function addComment(_: unknown, form: FormData) {
  const { supabase, uid } = await client();
  const id = String(form.get('reflection_id') ?? '');
  const body = String(form.get('body') ?? '').trim();
  if (!body) return { error: 'empty' };
  if (body.length > 1000) return { error: 'long' };
  const { error } = await supabase.from('comments').insert({ reflection_id: id, user_id: uid, body });
  if (error) return { error: error.message };
  refresh(id);
  return { ok: Date.now() };
}

export async function deleteComment(commentId: string, noteId: string) {
  const { supabase, uid } = await client();
  const { error } = await supabase.from('comments').delete().eq('id', commentId).eq('user_id', uid);
  if (error) return { error: error.message };
  refresh(noteId);
  return { ok: true };
}

export async function setHidden(kind: 'reflection' | 'comment', item: string, hide: boolean, noteId: string) {
  const { supabase } = await client();
  const { error } = await supabase.rpc('set_hidden', { kind, item, hide });
  if (error) return { error: error.message };
  refresh(noteId);
  return { ok: true };
}
