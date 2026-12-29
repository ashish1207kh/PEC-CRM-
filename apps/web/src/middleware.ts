import { NextRequest, NextResponse } from 'next/server';
import { resolveConfiguredHostSurface } from '@campusone/authentication';

const parseDomains = (raw?: string) =>
  (raw || '')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const host = req.headers.get('host') || '';
  const surface = resolveConfiguredHostSurface(host, {
    corporateDomains: parseDomains(process.env.NEXT_PUBLIC_CORPORATE_DOMAINS),
    platformDomains: parseDomains(process.env.NEXT_PUBLIC_PLATFORM_DOMAINS),
    discoveryDomains: parseDomains(process.env.NEXT_PUBLIC_DISCOVERY_DOMAINS),
  });

  if (surface === 'PLATFORM' && pathname === '/') {
    return NextResponse.rewrite(new URL('/platform/dashboard', req.url));
  }
  if (surface === 'DISCOVERY' && pathname === '/') {
    return NextResponse.rewrite(new URL('/login', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
