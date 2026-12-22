import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { routeAccessMap } from "./lib/settings";

const AUTH_HEADER_KEYS = [
  "x-auth-verified",
  "x-auth-user-id",
  "x-auth-user-role",
  "x-auth-user-email",
  "x-auth-user-phone",
];

function applyNoCacheHeaders(response: NextResponse) {
  response.headers.set(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0"
  );
  response.headers.set("CDN-Cache-Control", "no-store");
  response.headers.set("Surrogate-Control", "no-store");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  return response;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // SECURITY: Always strip client-supplied internal auth headers before any handling
  const requestHeaders = new Headers(request.headers);
  for (const key of AUTH_HEADER_KEYS) {
    requestHeaders.delete(key);
  }

  // Check if route matches any protected route
  let matchingRoute: string | null = null;
  for (const route of Object.keys(routeAccessMap)) {
    const pattern = new RegExp(`^${route}`);
    if (pattern.test(pathname)) {
      matchingRoute = route;
      break;
    }
  }

  // Quick check for Supabase session cookies
  const allCookies = request.cookies.getAll();
  const hasAuthCookie = allCookies.some(
    (c) => c.name.startsWith("sb-") && c.name.includes("-auth-token")
  );

  // 1. If user is visiting /sign-in and has no session cookie, allow immediately with zero Supabase calls
  if (pathname === "/sign-in" && !hasAuthCookie) {
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    return applyNoCacheHeaders(response);
  }

  // 2. If user is accessing a protected route without any session cookie, redirect immediately
  if (matchingRoute && !hasAuthCookie) {
    const redirectResponse = NextResponse.redirect(new URL("/sign-in", request.url));
    return applyNoCacheHeaders(redirectResponse);
  }

  // 3. If user is visiting root / with no session cookie, redirect immediately
  if (pathname === "/" && !hasAuthCookie) {
    const redirectResponse = NextResponse.redirect(new URL("/sign-in", request.url));
    return applyNoCacheHeaders(redirectResponse);
  }

  // 4. Public routes with no auth cookie: allow immediately without calling Supabase
  if ((pathname === "/manual" || pathname.startsWith("/manual/")) && !hasAuthCookie) {
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    return applyNoCacheHeaders(response);
  }

  // Verify auth ONCE in middleware and forward verified user details to Server Components
  let response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  let user: any = null;
  let role: string | undefined = undefined;
  let refreshedCookies: Array<{ name: string; value: string; options?: any }> = [];

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      console.error("Missing Supabase environment variables in middleware");
      const redirectResponse = NextResponse.redirect(new URL("/sign-in", request.url));
      return applyNoCacheHeaders(redirectResponse);
    }

    const supabase = createServerClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );
            refreshedCookies = cookiesToSet;
          },
        },
      }
    );

    const userRes = await supabase.auth.getUser();
    user = userRes.data?.user;
    role = user?.user_metadata?.role;
  } catch (authError) {
    console.error("Middleware auth verification error:", authError);
    const redirectResponse = NextResponse.redirect(new URL("/sign-in", request.url));
    return applyNoCacheHeaders(redirectResponse);
  }

  // Check route access permissions
  for (const route of Object.keys(routeAccessMap)) {
    const pattern = new RegExp(`^${route}`);
    if (pattern.test(pathname)) {
      const allowedRoles = routeAccessMap[route];
      if (!allowedRoles.includes(role || "")) {
        const redirectResponse = NextResponse.redirect(new URL(role ? `/${role}` : "/sign-in", request.url));
        return applyNoCacheHeaders(redirectResponse);
      }
    }
  }

  // Forward verified auth user info to Server Components via internal request headers
  requestHeaders.set("x-auth-verified", "1");
  if (user?.id) {
    requestHeaders.set("x-auth-user-id", user.id);
    if (role) requestHeaders.set("x-auth-user-role", role);
    if (user.email) requestHeaders.set("x-auth-user-email", user.email);
    if (user.phone) requestHeaders.set("x-auth-user-phone", user.phone);
  }

  response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  // Apply any refreshed session cookies from Supabase SSR
  if (refreshedCookies.length > 0) {
    refreshedCookies.forEach(({ name, value, options }) =>
      response.cookies.set(name, value, options)
    );
  }

  // Ensure HTML / page responses are never cached by CDN or browser
  return applyNoCacheHeaders(response);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|css|js|map)$).*)",
  ],
};
