import assert from "node:assert/strict";
import { beforeEach, describe, it, mock } from "node:test";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { NextRequest } from "next/server";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??= "sb_publishable_test";

type ClaimsResult =
	| { data: { claims: Record<string, unknown> }; error: null }
	| { data: null; error: Error | null };

type CookieSetter = (
	cookiesToSet: Array<{ name: string; value: string; options?: Record<string, unknown> }>,
) => void;

const state = {
	createServerClientCalls: 0,
	getClaimsCalls: 0,
	getUserCalls: 0,
	getClaimsHandler: async (_setAll?: CookieSetter): Promise<ClaimsResult> => ({
		data: null,
		error: null,
	}),
};

mock.module("@supabase/ssr", {
	namedExports: {
		createServerClient: (
			_url: string,
			_key: string,
			options: { cookies: { setAll: CookieSetter } },
		) => {
			state.createServerClientCalls++;
			return {
				auth: {
					getClaims: async () => {
						state.getClaimsCalls++;
						return state.getClaimsHandler(options.cookies.setAll);
					},
					getUser: async () => {
						state.getUserCalls++;
						return { data: { user: null }, error: null };
					},
				},
			};
		},
	},
});

const { config, proxy } = await import("@/proxy");

function makeRequest(path: string, cookies: Array<{ name: string; value: string }> = []) {
	const req = new NextRequest(new URL(path, "https://gpaflow.app"));
	for (const cookie of cookies) {
		req.cookies.set(cookie.name, cookie.value);
	}
	return req;
}

describe("proxy matcher", () => {
	const matchers = config.matcher.map((pattern) => getPathMatch(pattern));
	const matches = (path: string) => matchers.some((match) => Boolean(match(path)));

	it("skips static image assets and public informational routes", () => {
		const skippedPaths = [
			"/_next/static/chunks/app.js",
			"/_next/image",
			"/favicon.ico",
			"/favicon.png",
			"/study.svg",
			"/images/hero.webp",
			"/photos/avatar.jpg",
			"/photos/avatar.jpeg",
			"/api/ping",
			"/api/auth/callback",
			"/supported-universities",
		];

		for (const path of skippedPaths) {
			assert.equal(matches(path), false, `Expected ${path} to be skipped`);
		}
	});

	it("matches landing, auth, onboarding, and dashboard routes", () => {
		const matchedPaths = [
			"/",
			"/login",
			"/signup",
			"/forgot-password",
			"/reset-password",
			"/onboarding",
			"/dashboard",
			"/dashboard/semesters",
			"/dashboard/settings",
		];

		for (const path of matchedPaths) {
			assert.equal(matches(path), true, `Expected ${path} to match`);
		}
	});
});

describe("proxy auth boundary", () => {
	beforeEach(() => {
		state.createServerClientCalls = 0;
		state.getClaimsCalls = 0;
		state.getUserCalls = 0;
		state.getClaimsHandler = async () => ({ data: null, error: null });
	});

	it("bypasses Supabase client creation on landing page without session cookie", async () => {
		const res = await proxy(makeRequest("/", [{ name: "theme", value: "light" }]));

		assert.equal(res.status, 200);
		assert.equal(res.headers.get("location"), null);
		assert.equal(state.createServerClientCalls, 0);
	});

	it("bypasses Supabase client creation on auth pages without session cookie", async () => {
		const res = await proxy(makeRequest("/login"));

		assert.equal(res.status, 200);
		assert.equal(res.headers.get("location"), null);
		assert.equal(state.createServerClientCalls, 0);
	});

	it("redirects protected dashboard requests to /login without creating Supabase client when no cookie exists", async () => {
		const res = await proxy(makeRequest("/dashboard/semesters"));

		assert.equal(res.status, 307);
		assert.equal(new URL(res.headers.get("location")!).pathname, "/login");
		assert.equal(state.createServerClientCalls, 0);
	});

	it("redirects signed-in users on landing page to /dashboard via getClaims", async () => {
		state.getClaimsHandler = async () => ({
			data: { claims: { sub: "user-123", email: "ali@example.com" } },
			error: null,
		});

		const res = await proxy(makeRequest("/", [{ name: "sb-example-auth-token", value: "jwt" }]));

		assert.equal(res.status, 307);
		assert.equal(new URL(res.headers.get("location")!).pathname, "/dashboard");
		assert.equal(state.createServerClientCalls, 1);
		assert.equal(state.getClaimsCalls, 1);
		assert.equal(state.getUserCalls, 0);
	});

	it("redirects signed-in users with chunked session cookie on auth pages to /dashboard", async () => {
		state.getClaimsHandler = async () => ({
			data: { claims: { sub: "user-123" } },
			error: null,
		});

		const res = await proxy(
			makeRequest("/signup", [{ name: "sb-example-auth-token.0", value: "chunk-0" }]),
		);

		assert.equal(res.status, 307);
		assert.equal(new URL(res.headers.get("location")!).pathname, "/dashboard");
		assert.equal(state.getClaimsCalls, 1);
		assert.equal(state.getUserCalls, 0);
	});

	it("allows authenticated dashboard requests and forwards refreshed cookies", async () => {
		state.getClaimsHandler = async (setAll) => {
			setAll?.([{ name: "sb-example-auth-token", value: "refreshed-jwt", options: { path: "/" } }]);
			return {
				data: { claims: { sub: "user-123" } },
				error: null,
			};
		};

		const res = await proxy(
			makeRequest("/dashboard", [{ name: "sb-example-auth-token", value: "old-jwt" }]),
		);

		assert.equal(res.status, 200);
		assert.equal(res.cookies.get("sb-example-auth-token")?.value, "refreshed-jwt");
		assert.equal(state.getClaimsCalls, 1);
		assert.equal(state.getUserCalls, 0);
	});

	it("redirects dashboard requests with invalid or expired claims to /login", async () => {
		state.getClaimsHandler = async () => ({
			data: null,
			error: new Error("Invalid JWT"),
		});

		const res = await proxy(
			makeRequest("/dashboard", [{ name: "sb-example-auth-token", value: "bad-jwt" }]),
		);

		assert.equal(res.status, 307);
		assert.equal(new URL(res.headers.get("location")!).pathname, "/login");
		assert.equal(state.getClaimsCalls, 1);
		assert.equal(state.getUserCalls, 0);
	});
});
