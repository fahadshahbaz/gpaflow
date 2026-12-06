import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

const PROTECTED_PATHS = ["/dashboard"];
const AUTH_PATHS = ["/login", "/signup", "/forgot-password", "/reset-password"];

function hasSupabaseSessionCookie(request: NextRequest): boolean {
	return request.cookies
		.getAll()
		.some(
			(cookie) =>
				cookie.name.startsWith("sb-") &&
				cookie.name.includes("-auth-token") &&
				cookie.value.length > 0,
		);
}

export async function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;
	const isProtectedPath = PROTECTED_PATHS.some((path) => pathname.startsWith(path));
	const isAuthPath = AUTH_PATHS.some((path) => pathname.startsWith(path));

	if (!hasSupabaseSessionCookie(request)) {
		if (isProtectedPath) {
			return NextResponse.redirect(new URL("/login", request.url));
		}
		return NextResponse.next({ request });
	}

	let response = NextResponse.next({ request });

	const supabase = createServerClient(
		process.env.NEXT_PUBLIC_SUPABASE_URL!,
		process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!,
		{
			cookies: {
				getAll() {
					return request.cookies.getAll();
				},
				setAll(cookiesToSet) {
					for (const { name, value } of cookiesToSet) {
						request.cookies.set(name, value);
					}
					response = NextResponse.next({ request });
					for (const { name, value, options } of cookiesToSet) {
						response.cookies.set(name, value, options);
					}
				},
			},
		},
	);

	const { data, error } = await supabase.auth.getClaims();
	const isAuthenticated = !error && Boolean(data?.claims?.sub);

	if (isProtectedPath && !isAuthenticated) {
		const redirectResponse = NextResponse.redirect(new URL("/login", request.url));
		for (const cookie of response.cookies.getAll()) {
			redirectResponse.cookies.set(cookie);
		}
		return redirectResponse;
	}

	if ((pathname === "/" || isAuthPath) && isAuthenticated) {
		return NextResponse.redirect(new URL("/dashboard", request.url));
	}

	return response;
}

export const config = {
	matcher: [
		/*
		 * Match all request paths except for the ones starting with:
		 * - _next/static (static files)
		 * - _next/image (image optimization files)
		 * - favicon.ico (favicon file)
		 * - api routes (handled separately)
		 * - supported-universities (public informational route)
		 * - static image assets (svg, png, jpg, jpeg, gif, webp, ico)
		 */
		"/((?!_next/static|_next/image|favicon\\.ico|api/|supported-universities(?:/|$)|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
	],
};
