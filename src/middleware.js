import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';

const PUBLIC_PATHS = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/privacy',
  '/terms',
  '/refund-policy',
  '/shipping-policy',
  '/contact',
  '/faq',
  '/robots.txt',
  '/sitemap.xml',
  '/icon.png',
  '/apple-icon.png',
];

function isPublicPath(pathname) {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function middleware(request) {
  const host = request.headers.get('host') || '';

  // 1. Canonical domain redirect: ensure all *.vercel.app domains redirect to davinciwalebhaiya.com
  // so Razorpay's registered domain validation always matches and never gets blocked
  if (host.includes('vercel.app')) {
    const canonicalUrl = request.nextUrl.clone();
    canonicalUrl.host = 'davinciwalebhaiya.com';
    canonicalUrl.protocol = 'https:';
    canonicalUrl.port = '';
    return NextResponse.redirect(canonicalUrl, 308);
  }

  const pathname = request.nextUrl.pathname;

  // 2. Skip Supabase auth session refresh for public API endpoints
  if (
    pathname.startsWith('/api/') &&
    !pathname.startsWith('/api/admin') &&
    !pathname.startsWith('/api/account')
  ) {
    return NextResponse.next({ request });
  }

  // 3. Check if request carries any Supabase auth cookies
  const allCookies = request.cookies.getAll();
  const hasAuthCookie = allCookies.some((c) => c.name.startsWith('sb-'));
  const publicRoute = isPublicPath(pathname);

  // Fast-path redirect for unauthenticated visitors hitting protected storefront/app routes (0 Vercel CPU)
  if (!hasAuthCookie) {
    if (!publicRoute && !pathname.startsWith('/api/')) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      const target = pathname + (request.nextUrl.search || '');
      if (target && target !== '/') {
        loginUrl.search = `?next=${encodeURIComponent(target)}`;
      } else {
        loginUrl.search = '';
      }
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookies) =>
          cookies.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response = NextResponse.next({ request });
            response.cookies.set(name, value, options);
          }),
      },
    }
  );

  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data?.user || null;
  } catch (err) {
    // Ignore network/auth refresh error in middleware
  }

  // If auth cookie was expired/invalid and route requires login, redirect to /login
  if (!user && !publicRoute && !pathname.startsWith('/api/')) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    const target = pathname + (request.nextUrl.search || '');
    if (target && target !== '/') {
      loginUrl.search = `?next=${encodeURIComponent(target)}`;
    } else {
      loginUrl.search = '';
    }
    return NextResponse.redirect(loginUrl);
  }

  // If already logged in and visiting /login or /signup (without needs2fa=1), send straight to website
  const isNeeds2FA = request.nextUrl.searchParams.get('needs2fa') === '1';
  if (user && !isNeeds2FA && (pathname === '/login' || pathname === '/signup')) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = '/';
    homeUrl.search = '';
    return NextResponse.redirect(homeUrl);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff|woff2|ttf|otf|mp4|webm|zip|tar|gz)$).*)',
  ],
};
