import assert from "node:assert/strict";
import { beforeEach, describe, it, mock } from "node:test";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??= "sb_publishable_test";

class RedirectError extends Error {
	url: string;
	constructor(url: string) {
		super(`REDIRECT:${url}`);
		this.url = url;
	}
}

const state = {
	getClaimsCalls: 0,
	getUserCalls: 0,
	updateUserCalls: [] as Array<Record<string, unknown>>,
	refreshSessionCalls: 0,
	getClaimsResult: { data: null, error: null } as {
		data: { claims: Record<string, unknown> } | null;
		error: Error | null;
	},
	getUserResult: { data: { user: null }, error: null } as {
		data: { user: Record<string, unknown> | null };
		error: Error | null;
	},
	updateUserResult: { data: { user: null }, error: null } as {
		data: { user: Record<string, unknown> | null };
		error: { message: string } | null;
	},
	refreshSessionResult: { data: { user: null, session: null }, error: null } as {
		data: { user: Record<string, unknown> | null; session: Record<string, unknown> | null };
		error: { message: string } | null;
	},
};

mock.module("next/headers", {
	namedExports: {
		cookies: async () => ({
			getAll: () => [],
			set: () => {},
		}),
		headers: async () => new Headers({ host: "localhost:3000" }),
	},
});

mock.module("next/navigation", {
	namedExports: {
		redirect: (url: string) => {
			throw new RedirectError(url);
		},
	},
});

mock.module("next/cache", {
	namedExports: {
		io: async () => {},
		updateTag: () => {},
	},
});

mock.module("@supabase/ssr", {
	namedExports: {
		createServerClient: () => ({
			auth: {
				getClaims: async () => {
					state.getClaimsCalls++;
					return state.getClaimsResult;
				},
				getUser: async () => {
					state.getUserCalls++;
					return state.getUserResult;
				},
				updateUser: async (attrs: Record<string, unknown>) => {
					state.updateUserCalls.push(attrs);
					return state.updateUserResult;
				},
				refreshSession: async () => {
					state.refreshSessionCalls++;
					return state.refreshSessionResult;
				},
			},
		}),
	},
});

const auth = await import("@/lib/supabase/auth");

describe("auth claims and server verification boundary", () => {
	beforeEach(() => {
		state.getClaimsCalls = 0;
		state.getUserCalls = 0;
		state.updateUserCalls = [];
		state.refreshSessionCalls = 0;
		state.getClaimsResult = { data: null, error: null };
		state.getUserResult = { data: { user: null }, error: null };
		state.updateUserResult = { data: { user: null }, error: null };
		state.refreshSessionResult = { data: { user: null, session: null }, error: null };
	});

	it("getClaims returns verified JWT claims without calling remote getUser", async () => {
		state.getClaimsResult = {
			data: {
				claims: {
					sub: "user-123",
					email: "student@numl.edu.pk",
					user_metadata: {
						name: "Ayesha",
						university: "numl",
						target_gpa: 3.7,
					},
				},
			},
			error: null,
		};

		const claims = await auth.getClaims();

		assert.deepEqual(claims, {
			sub: "user-123",
			email: "student@numl.edu.pk",
			user_metadata: {
				name: "Ayesha",
				university: "numl",
				target_gpa: 3.7,
			},
		});
		assert.equal(state.getClaimsCalls, 1);
		assert.equal(state.getUserCalls, 0);
	});

	it("getClaims returns null on verification error", async () => {
		state.getClaimsResult = {
			data: null,
			error: new Error("JWT signature invalid"),
		};

		const claims = await auth.getClaims();
		assert.equal(claims, null);
		assert.equal(state.getUserCalls, 0);
	});

	it("hasCompletedOnboarding reads university metadata from getClaims without calling getUser", async () => {
		state.getClaimsResult = {
			data: {
				claims: {
					sub: "user-123",
					user_metadata: { university: "gcwuf" },
				},
			},
			error: null,
		};

		const completed = await auth.hasCompletedOnboarding();

		assert.equal(completed, true);
		assert.equal(state.getClaimsCalls, 1);
		assert.equal(state.getUserCalls, 0);
	});

	it("resetPassword enforces server-verified getUser before updating password", async () => {
		const formData = new FormData();
		formData.set("password", "newpass123");
		formData.set("confirmPassword", "newpass123");

		state.getUserResult = { data: { user: null }, error: new Error("Session revoked") };

		const result = await auth.resetPassword({}, formData);

		assert.equal(state.getUserCalls, 1);
		assert.equal(state.updateUserCalls.length, 0);
		assert.ok(result.error);
	});

	it("resetPassword updates password and redirects to /login when getUser succeeds", async () => {
		const formData = new FormData();
		formData.set("password", "newpass123");
		formData.set("confirmPassword", "newpass123");

		state.getUserResult = { data: { user: { id: "user-123" } }, error: null };

		await assert.rejects(
			() => auth.resetPassword({}, formData),
			(err: unknown) => err instanceof RedirectError && err.url === "/login",
		);
		assert.equal(state.getUserCalls, 1);
		assert.deepEqual(state.updateUserCalls, [{ password: "newpass123" }]);
	});

	it("updateUserName enforces server-verified getUser and refreshes session claims", async () => {
		const formData = new FormData();
		formData.set("name", "  Fahad  ");

		state.getUserResult = { data: { user: { id: "user-123" } }, error: null };

		const result = await auth.updateUserName({}, formData);

		assert.equal(result.success, "Name updated successfully");
		assert.equal(state.getUserCalls, 1);
		assert.deepEqual(state.updateUserCalls, [{ data: { name: "Fahad" } }]);
		assert.equal(state.refreshSessionCalls, 1);
	});

	it("updateTargetGpa refreshes session claims after updating user metadata", async () => {
		const result = await auth.updateTargetGpa(3.85);

		assert.equal(result.success, "Target GPA updated");
		assert.deepEqual(state.updateUserCalls, [{ data: { target_gpa: 3.85 } }]);
		assert.equal(state.refreshSessionCalls, 1);
	});

	it("updateUniversity refreshes session claims after updating user metadata", async () => {
		const result = await auth.updateUniversity("gcuf_eng");

		assert.equal(result.success, "University updated");
		assert.deepEqual(state.updateUserCalls, [{ data: { university: "gcuf_eng" } }]);
		assert.equal(state.refreshSessionCalls, 1);
	});

	it("updateUniversity does not refresh session if updateUser fails", async () => {
		state.updateUserResult = { data: { user: null }, error: { message: "Update failed" } };

		const result = await auth.updateUniversity("numl");

		assert.equal(result.error, "Update failed");
		assert.equal(state.refreshSessionCalls, 0);
	});
});
