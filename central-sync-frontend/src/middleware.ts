import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const protectedPaths = ['/menus', '/batches', '/hospitals', '/presets', '/logs'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has('central_session');

  const isRoot = pathname === '/';
  const isProtected = isRoot || protectedPaths.some((p) => pathname === p || pathname.startsWith(p + '/'));
  const isLogin = pathname === '/login' || pathname.startsWith('/login/');

  // 1. Jika belum login mencoba akses halaman terproteksi -> redirect ke /login
  if (isProtected && !hasSession) {
    const loginUrl = new URL('/login', request.url);
    if (!isRoot) {
      loginUrl.searchParams.set('redirect', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // 2. Jika SUDAH login mencoba akses halaman /login -> redirect ke / (dashboard)
  if (isLogin && hasSession) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|api/).*)',
  ],
};
