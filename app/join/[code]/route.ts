import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { GROUP_COOKIE } from '@/lib/context';

// Opening an invite link joins the group straight away (the link is the permission).
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const origin = new URL(request.url).origin;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('join_group', { code });
  if (error || !data) {
    return NextResponse.redirect(new URL(`/welcome?join_error=1&code=${encodeURIComponent(code)}`, origin));
  }
  const res = NextResponse.redirect(new URL('/board?joined=1', origin));
  res.cookies.set(GROUP_COOKIE, data as string, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  return res;
}
