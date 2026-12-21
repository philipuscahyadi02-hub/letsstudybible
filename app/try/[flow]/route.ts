import { NextResponse, type NextRequest } from 'next/server';
import { FLOW_COOKIE } from '@/lib/flow';

// Test links: /try/a, /try/b, /try/classic → switch design and open Today.
export async function GET(request: NextRequest, { params }: { params: Promise<{ flow: string }> }) {
  const { flow } = await params;
  const url = request.nextUrl.clone();
  url.pathname = '/';
  url.search = '';
  const res = NextResponse.redirect(url);
  if (flow === 'a' || flow === 'b') res.cookies.set(FLOW_COOKIE, flow, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  else res.cookies.delete(FLOW_COOKIE);
  return res;
}
