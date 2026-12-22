import { NextResponse, type NextRequest } from 'next/server';

// Old test links (/try/a, /try/b, /try/classic): there is one design now — clear the old cookie and open Today.
export async function GET(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = '/';
  url.search = '';
  const res = NextResponse.redirect(url);
  res.cookies.delete('lsb_flow');
  return res;
}
