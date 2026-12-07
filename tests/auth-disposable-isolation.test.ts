import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { beforeEach, describe, it, mock } from "node:test";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??= "sb_publishable_test";

const require = createRequire(import.meta.url);

function isMailcheckerLoaded(): boolean {
	return Object.keys(require.cache).some((id) => id.includes("mailchecker"));
}

class RedirectError extends Error {
	url: string;
	constructor(url: string) {
		super(`REDIRECT:${url}`);
		this.url = url;
	}
}

const state = {
	signUpCalls: [] as Array<Record<string, unknown>>,
	signInCalls: [] as Array<Record<string, unknown>>,
	signOutCalls: 0,
	resetPasswordEmailCalls: [] as Array<Record<string, unknown>>,
	signUpResult: {
		data: { user: { id: "user-1" }, session: null },
		error: null,
	} as {
		data: { user: Record<string, unknown> | null; session: Record<string, unknown> | null };
		error: { message: string } | null;
	},
	signInResult: {
		data: { user: { id: "user-1" }, session: {} },
		error: null,
	} as {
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
				getClaims: async () => ({
					data: { claims: { sub: "user-1", user_metadata: { university: "numl" } } },
					error: null,
				}),
				getUser: async () => ({
					data: { user: { id: "user-1" } },
					error: null,
				}),
				signUp: async (payload: Record<string, unknown>) => {
					state.signUpCalls.push(payload);
					return state.signUpResult;
				},
				signInWithPassword: async (payload: Record<string, unknown>) => {
					state.signInCalls.push(payload);
					return state.signInResult;
				},
				signOut: async () => {
					state.signOutCalls++;
					return { error: null };
				},
				resetPasswordForEmail: async (email: string, options: Record<string, unknown>) => {
					state.resetPasswordEmailCalls.push({ email, options });
					return { error: null };
				},
				updateUser: async () => ({ data: { user: { id: "user-1" } }, error: null }),
				refreshSession: async () => ({
					data: { user: { id: "user-1" }, session: {} },
					error: null,
				}),
			},
		}),
	},
});

const validationsAuth = await import("@/lib/validations/auth");
const auth = await import("@/lib/supabase/auth");

describe("disposable email isolation", () => {
	beforeEach(() => {
		state.signUpCalls = [];
		state.signInCalls = [];
		state.signOutCalls = 0;
		state.resetPasswordEmailCalls = [];
		state.signUpResult = {
			data: { user: { id: "user-1" }, session: null },
			error: null,
		};
		state.signInResult = {
			data: { user: { id: "user-1" }, session: {} },
			error: null,
		};
	});

	it("does not load mailchecker when importing shared auth validations and auth actions", () => {
		assert.equal(isMailcheckerLoaded(), false);
		assert.equal(
			validationsAuth.authSchema.safeParse({
				email: "student@numl.edu.pk",
				password: "password123",
			}).success,
			true,
		);
		assert.equal(isMailcheckerLoaded(), false);
	});

	it("executes signIn, signOut, password reset, onboarding, and profile updates without loading mailchecker", async () => {
		const signInForm = new FormData();
		signInForm.set("email", "student@numl.edu.pk");
		signInForm.set("password", "password123");

		await assert.rejects(
			() => auth.signIn({}, signInForm),
			(err: unknown) => err instanceof RedirectError && err.url === "/dashboard",
		);
		assert.equal(state.signInCalls.length, 1);

		await assert.rejects(
			() => auth.signOut(),
			(err: unknown) => err instanceof RedirectError && err.url === "/login",
		);
		assert.equal(state.signOutCalls, 1);

		const forgotForm = new FormData();
		forgotForm.set("email", "student@numl.edu.pk");
		const forgotRes = await auth.forgotPassword({}, forgotForm);
		assert.equal(forgotRes.success, "Check your email for the password reset link");

		const resetForm = new FormData();
		resetForm.set("password", "newpass123");
		resetForm.set("confirmPassword", "newpass123");
		await assert.rejects(
			() => auth.resetPassword({}, resetForm),
			(err: unknown) => err instanceof RedirectError && err.url === "/login",
		);

		const nameForm = new FormData();
		nameForm.set("name", "Ayesha");
		assert.equal((await auth.updateUserName({}, nameForm)).success, "Name updated successfully");
		assert.equal((await auth.updateTargetGpa(3.7)).success, "Target GPA updated");
		assert.equal((await auth.updateUniversity("numl")).success, "University updated");
		assert.equal(await auth.hasCompletedOnboarding(), true);

		assert.equal(isMailcheckerLoaded(), false);
	});

	it("signIn validates email format and password without invoking mailchecker", async () => {
		const badEmailForm = new FormData();
		badEmailForm.set("email", "not-an-email");
		badEmailForm.set("password", "password123");

		const badEmailRes = await auth.signIn({}, badEmailForm);
		assert.deepEqual(badEmailRes.fieldErrors?.email, ["Please enter a valid email address"]);
		assert.equal(state.signInCalls.length, 0);
		assert.equal(isMailcheckerLoaded(), false);

		const disposableSignInForm = new FormData();
		disposableSignInForm.set("email", "legacy-user@mailinator.com");
		disposableSignInForm.set("password", "password123");
		await assert.rejects(
			() => auth.signIn({}, disposableSignInForm),
			(err: unknown) => err instanceof RedirectError && err.url === "/dashboard",
		);
		assert.equal(state.signInCalls.length, 1);
		assert.equal(isMailcheckerLoaded(), false);
	});

	it("signUp lazily loads mailchecker and rejects disposable email addresses with the existing error message", async () => {
		assert.equal(isMailcheckerLoaded(), false);
		const formData = new FormData();
		formData.set("name", "Fahad");
		formData.set("email", "throwaway@mailinator.com");
		formData.set("password", "password123");

		const result = await auth.signUp({}, formData);

		assert.equal(isMailcheckerLoaded(), true);
		assert.deepEqual(result.fieldErrors?.email, ["Disposable emails are not allowed"]);
		assert.equal(state.signUpCalls.length, 0);
	});

	it("signUp validates required fields and allows valid non-disposable email registrations", async () => {
		const invalidForm = new FormData();
		invalidForm.set("name", "A");
		invalidForm.set("email", "student@numl.edu.pk");
		invalidForm.set("password", "123");

		const invalidRes = await auth.signUp({}, invalidForm);
		assert.deepEqual(invalidRes.fieldErrors?.name, ["Name must be at least 2 characters"]);
		assert.deepEqual(invalidRes.fieldErrors?.password, ["Password must be at least 6 characters"]);
		assert.equal(state.signUpCalls.length, 0);

		const malformedEmailForm = new FormData();
		malformedEmailForm.set("name", "Ayesha");
		malformedEmailForm.set("email", "not-an-email");
		malformedEmailForm.set("password", "password123");
		const malformedRes = await auth.signUp({}, malformedEmailForm);
		assert.equal(malformedRes.fieldErrors?.email?.[0], "Please enter a valid email address");
		assert.equal(state.signUpCalls.length, 0);

		const validForm = new FormData();
		validForm.set("name", "Ayesha");
		validForm.set("email", "ayesha@numl.edu.pk");
		validForm.set("password", "password123");

		state.signUpResult = {
			data: { user: null, session: null },
			error: { message: "User already registered" },
		};
		const errorRes = await auth.signUp({}, validForm);
		assert.equal(errorRes.error, "User already registered");

		state.signUpResult = {
			data: { user: { id: "user-1" }, session: null },
			error: null,
		};
		const confirmationRes = await auth.signUp({}, validForm);
		assert.equal(confirmationRes.success, "Check your email for the confirmation link");
		assert.equal(state.signUpCalls.length, 2);

		state.signUpResult = {
			data: { user: { id: "user-1" }, session: { access_token: "token" } },
			error: null,
		};
		await assert.rejects(
			() => auth.signUp({}, validForm),
			(err: unknown) => err instanceof RedirectError && err.url === "/dashboard",
		);
	});
});
