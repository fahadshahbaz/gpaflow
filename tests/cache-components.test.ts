import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, it, mock } from "node:test";
import React from "react";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??= "sb_publishable_test";
process.env.SUPABASE_SERVICE_ROLE_KEY ??= "sb_service_role_test";

type DbCall = {
	clientKind: "ssr" | "service";
	table: string;
	action: string;
	payload?: unknown;
	filters: Array<[string, unknown]>;
};

const state = {
	cookiesCalls: 0,
	getClaimsCalls: 0,
	getUserCalls: 0,
	cacheTagCalls: [] as string[][],
	cacheLifeCalls: [] as unknown[],
	updateTagCalls: [] as string[],
	revalidatePathCalls: [] as string[],
	dbCalls: [] as DbCall[],
	claimsResult: {
		data: {
			claims: {
				sub: "user-123",
				email: "student@numl.edu.pk",
				user_metadata: {
					name: "Ayesha",
					university: "gcuf_arts",
					target_gpa: 3.7,
				},
			},
		},
		error: null,
	} as {
		data: { claims: Record<string, unknown> } | null;
		error: Error | null;
	},
	updateUserResult: {
		data: { user: { id: "user-123" } },
		error: null,
	} as {
		data: { user: { id: string } | null };
		error: { message: string } | null;
	},
	refreshSessionResult: {
		data: { user: { id: "user-123" }, session: {} },
		error: null as { message: string } | null,
	},
	semestersRows: [
		{
			id: "sem-1",
			name: "Fall 2025",
			semester_number: 1,
			year: 2025,
			subjects: [
				{
					id: "sub-1",
					name: "Algorithms",
					obtained_marks: 85,
					total_marks: 100,
					credit_hours: 3,
				},
				{
					id: "sub-2",
					name: "Databases",
					obtained_marks: 75,
					total_marks: 100,
					credit_hours: 3,
				},
			],
		},
	],
};

mock.module("next/headers", {
	namedExports: {
		cookies: async () => {
			state.cookiesCalls++;
			return {
				getAll: () => [],
				set: () => {},
			};
		},
		headers: async () => new Headers({ host: "localhost:3000" }),
	},
});

mock.module("next/navigation", {
	namedExports: {
		redirect: (url: string) => {
			throw new Error(`REDIRECT:${url}`);
		},
		usePathname: () => "/dashboard",
		useRouter: () => ({
			push: () => {},
			refresh: () => {},
			back: () => {},
		}),
	},
});

mock.module("next/cache", {
	namedExports: {
		cacheTag: (...tags: string[]) => {
			state.cacheTagCalls.push(tags);
		},
		cacheLife: (profile: unknown) => {
			state.cacheLifeCalls.push(profile);
		},
		updateTag: (tag: string) => {
			state.updateTagCalls.push(tag);
		},
		revalidatePath: (targetPath: string) => {
			state.revalidatePathCalls.push(targetPath);
		},
	},
});

function createQueryBuilder(clientKind: "ssr" | "service", table: string) {
	const filters: Array<[string, unknown]> = [];
	let mode: "select" | "insert" | "update" | "delete" = "select";
	let payload: unknown;
	let singleMode = false;

	const execute = async () => {
		const action = singleMode ? `${mode}:single` : mode;
		state.dbCalls.push({ clientKind, table, action, payload, filters: [...filters] });

		if (mode === "insert" || mode === "update" || mode === "delete") {
			return { data: null, error: null };
		}

		if (table === "semesters") {
			if (singleMode) {
				return { data: { id: "sem-1", semester_number: 1 }, error: null };
			}
			return { data: state.semestersRows, error: null };
		}

		return { data: singleMode ? null : [], error: null };
	};

	const promise = Promise.resolve().then(() => execute());
	const builder = Object.assign(promise, {
		select: () => {
			mode = "select";
			return builder;
		},
		insert: (data: unknown) => {
			mode = "insert";
			payload = data;
			return builder;
		},
		update: (data: unknown) => {
			mode = "update";
			payload = data;
			return builder;
		},
		delete: () => {
			mode = "delete";
			return builder;
		},
		eq: (col: string, val: unknown) => {
			filters.push([col, val]);
			return builder;
		},
		order: () => builder,
		limit: () => builder,
		single: () => {
			singleMode = true;
			return builder;
		},
	});

	return builder;
}

mock.module("@supabase/ssr", {
	namedExports: {
		createServerClient: () => ({
			auth: {
				getClaims: async () => {
					state.getClaimsCalls++;
					return state.claimsResult;
				},
				getUser: async () => {
					state.getUserCalls++;
					return {
						data: {
							user: {
								id: "user-123",
								email: "student@numl.edu.pk",
								user_metadata: { name: "Ayesha" },
							},
						},
						error: null,
					};
				},
				updateUser: async () => state.updateUserResult,
				refreshSession: async () => state.refreshSessionResult,
			},
			from: (table: string) => createQueryBuilder("ssr", table),
			rpc: async () => ({ data: { id: "sem-new", semester_number: 2 }, error: null }),
		}),
	},
});

mock.module("@supabase/supabase-js", {
	namedExports: {
		createClient: () => ({
			from: (table: string) => createQueryBuilder("service", table),
		}),
	},
});

const nextConfigModule = await import("@/next.config");
const queries = await import("@/lib/supabase/queries");
const mutations = await import("@/lib/supabase/mutations");
const auth = await import("@/lib/supabase/auth");
const DashboardLayout = (await import("@/app/dashboard/layout")).default;
const DashboardPage = (await import("@/app/dashboard/page")).default;
const SemestersPage = (await import("@/app/dashboard/semesters/page")).default;
const SettingsPage = (await import("@/app/dashboard/settings/page")).default;

describe("Ticket 05: Cache Components and streaming dashboard shell", () => {
	beforeEach(() => {
		state.cookiesCalls = 0;
		state.getClaimsCalls = 0;
		state.getUserCalls = 0;
		state.cacheTagCalls = [];
		state.cacheLifeCalls = [];
		state.updateTagCalls = [];
		state.revalidatePathCalls = [];
		state.dbCalls = [];
		state.claimsResult = {
			data: {
				claims: {
					sub: "user-123",
					email: "student@numl.edu.pk",
					user_metadata: {
						name: "Ayesha",
						university: "gcuf_arts",
						target_gpa: 3.7,
					},
				},
			},
			error: null,
		};
		state.updateUserResult = { data: { user: { id: "user-123" } }, error: null };
		state.refreshSessionResult = { data: { user: { id: "user-123" }, session: {} }, error: null };
	});

	it("enables cacheComponents and partialPrefetching in next.config.ts", () => {
		const config = nextConfigModule.default;
		assert.equal(config.cacheComponents, true);
		assert.equal(config.partialPrefetching, true);
	});

	it("caches getSemesters and getDashboardStats behind primitive (userId, university) args without calling cookies inside the cached query", async () => {
		const semesters = await queries.getSemesters("user-123", "gcuf_arts");
		assert.equal(semesters.length, 1);
		assert.equal(semesters[0].total_credit_hours, 6);
		assert.equal(semesters[0].subjects[0].letter_grade, "A");

		// Passing primitive university directly must not touch cookies() or getClaims()
		assert.equal(state.cookiesCalls, 0);
		assert.equal(state.getClaimsCalls, 0);

		const stats = await queries.getDashboardStats("user-123", 3.7, "gcuf_arts");
		assert.equal(stats.semesterCount, 1);
		assert.equal(stats.totalCreditHours, 6);
		assert.equal(stats.targetGpa, 3.7);
		assert.equal(state.cookiesCalls, 0);

		// Verify per-user cacheTag and cacheLife are applied, and service client filters by user_id
		assert.ok(state.cacheTagCalls.some((tags) => tags.includes("user-data:user-123")));
		assert.ok(state.cacheLifeCalls.length >= 1);
		const serviceRead = state.dbCalls.find(
			(call) => call.clientKind === "service" && call.table === "semesters",
		);
		assert.ok(serviceRead, "Expected cached query to read via non-cookie Supabase client");
		assert.ok(
			serviceRead.filters.some(([col, val]) => col === "user_id" && val === "user-123"),
			"Expected cached query to filter explicitly by user_id",
		);
	});

	it("marks cached query helpers with the 'use cache' directive and never passes tokens or cookies into cache keys", () => {
		const queriesSource = fs.readFileSync(
			path.join(process.cwd(), "lib/supabase/queries.ts"),
			"utf8",
		);
		assert.match(queriesSource, /["']use cache["']/);
		assert.doesNotMatch(queriesSource, /@\/lib\/supabase\/server|cookies\(/);
	});

	it("invalidates the user's cache tag via updateTag instead of revalidatePath on all semester, subject, target GPA, and university mutations", async () => {
		await mutations.createSemester("Spring 2026");
		await mutations.updateSemester("sem-1", "Spring 2026 Revised");
		await mutations.deleteSemester("sem-1");
		await mutations.createSubject("sem-1", {
			name: "Compilers",
			obtained_marks: 85,
			total_marks: 100,
			credit_hours: 3,
		});
		await mutations.updateSubject("sub-1", "sem-1", { name: "Compiler Design" });
		await mutations.deleteSubject("sub-1", "sem-1");

		assert.equal(state.revalidatePathCalls.length, 0);
		assert.equal(state.updateTagCalls.length, 6);
		for (const tag of state.updateTagCalls) {
			assert.equal(tag, "user-data:user-123");
		}

		state.updateTagCalls = [];
		const gpaRes = await auth.updateTargetGpa(3.85);
		assert.equal(gpaRes.success, "Target GPA updated");
		const uniRes = await auth.updateUniversity("numl");
		assert.equal(uniRes.success, "University updated");
		assert.deepEqual(state.updateTagCalls, ["user-data:user-123", "user-data:user-123"]);

		// Failed updates must not invalidate cache tags
		state.updateTagCalls = [];
		state.updateUserResult = { data: { user: null }, error: { message: "Update failed" } };
		const failRes = await auth.updateUniversity("gcwuf");
		assert.equal(failRes.error, "Update failed");
		assert.equal(state.updateTagCalls.length, 0);
	});

	it("renders dashboard layout shell without blocking on getClaims() or getDashboardStats()", () => {
		const child = React.createElement("div", { "data-testid": "child" }, "Child Route");
		const result = DashboardLayout({ children: child }) as React.ReactElement<{
			children?: React.ReactNode;
		}>;

		// Layout root must return synchronously without awaiting session or stats queries
		assert.ok(React.isValidElement(result));
		assert.equal(state.getClaimsCalls, 0);
		assert.equal(state.cookiesCalls, 0);
		assert.equal(state.dbCalls.length, 0);

		// Verify layout wraps dynamic banner/nav in Suspense boundaries
		const childrenArray = React.Children.toArray(result.props.children);
		const suspenseCount = childrenArray.filter(
			(node) => React.isValidElement(node) && node.type === React.Suspense,
		).length;
		assert.ok(
			suspenseCount >= 2,
			"Expected GraduationBanner and TopNav behind Suspense boundaries",
		);
	});

	it("renders Settings, Overview, and Semesters pages behind Suspense without blocking layout or fetching semesters for Settings", () => {
		const settingsEl = SettingsPage() as React.ReactElement;
		const overviewEl = DashboardPage() as React.ReactElement;
		const semestersEl = SemestersPage() as React.ReactElement;

		assert.ok(React.isValidElement(settingsEl));
		assert.ok(React.isValidElement(overviewEl));
		assert.ok(React.isValidElement(semestersEl));

		assert.equal(settingsEl.type, React.Suspense);
		assert.equal(overviewEl.type, React.Suspense);
		assert.equal(semestersEl.type, React.Suspense);

		assert.equal(state.getClaimsCalls, 0);
		assert.equal(state.getUserCalls, 0);
		assert.equal(state.dbCalls.length, 0);
	});
});
