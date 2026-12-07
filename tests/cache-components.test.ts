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

const defaultSemestersRows = [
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
				total_marks: null as number | null,
				credit_hours: 3,
			},
			{
				id: "sub-2",
				name: "Databases",
				obtained_marks: 75,
				total_marks: 100 as number | null,
				credit_hours: 3,
			},
		],
	},
];

const state = {
	ioCalls: 0,
	cookiesCalls: 0,
	createServerClientCalls: 0,
	callOrder: [] as string[],
	ioGate: null as Promise<void> | null,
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
	userResult: {
		data: {
			user: {
				id: "user-123",
				email: "student@numl.edu.pk",
				user_metadata: { name: "Ayesha" },
			},
		},
		error: null,
	} as {
		data: { user: Record<string, unknown> | null };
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
	semestersQueryResult: {
		data: defaultSemestersRows as unknown[] | null,
		error: null as { message: string } | null,
	},
};

mock.module("next/headers", {
	namedExports: {
		cookies: async () => {
			state.cookiesCalls++;
			state.callOrder.push("cookies");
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
		io: async () => {
			state.ioCalls++;
			state.callOrder.push("io");
			if (state.ioGate) {
				await state.ioGate;
			}
		},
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
			return { data: { id: "row-1" }, error: null };
		}

		if (table === "semesters") {
			if (singleMode) {
				return { data: { id: "sem-1", semester_number: 1 }, error: null };
			}
			return state.semestersQueryResult;
		}

		return { data: singleMode ? null : [], error: null };
	};

	const promise = Promise.resolve().then(() => execute());
	const builder = Object.assign(promise, {
		select: () => builder,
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
		maybeSingle: () => {
			singleMode = true;
			return builder;
		},
	});

	return builder;
}

mock.module("@supabase/ssr", {
	namedExports: {
		createServerClient: () => {
			state.createServerClientCalls++;
			state.callOrder.push("createServerClient");
			return {
				auth: {
					getClaims: async () => {
						state.getClaimsCalls++;
						return state.claimsResult;
					},
					getUser: async () => {
						state.getUserCalls++;
						return state.userResult;
					},
					updateUser: async () => state.updateUserResult,
					refreshSession: async () => state.refreshSessionResult,
				},
				from: (table: string) => createQueryBuilder("ssr", table),
				rpc: async () => ({ data: { id: "sem-new", semester_number: 2 }, error: null }),
			};
		},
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
const { createClient: createServerSupabaseClient } = await import("@/lib/supabase/server");
const queries = await import("@/lib/supabase/queries");
const mutations = await import("@/lib/supabase/mutations");
const auth = await import("@/lib/supabase/auth");
const DashboardLayout = (await import("@/app/dashboard/layout")).default;
const DashboardPage = (await import("@/app/dashboard/page")).default;
const SemestersPage = (await import("@/app/dashboard/semesters/page")).default;
const SettingsPage = (await import("@/app/dashboard/settings/page")).default;
const sections = await import("@/components/dashboard/dashboard-sections");
const { GraduationBanner } = await import("@/components/dashboard/graduation-banner");
const { TopNav } = await import("@/components/top-nav");

describe("Ticket 05: Cache Components and streaming dashboard shell", () => {
	beforeEach(() => {
		state.ioCalls = 0;
		state.cookiesCalls = 0;
		state.createServerClientCalls = 0;
		state.callOrder = [];
		state.ioGate = null;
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
		state.userResult = {
			data: {
				user: {
					id: "user-123",
					email: "student@numl.edu.pk",
					user_metadata: { name: "Ayesha" },
				},
			},
			error: null,
		};
		state.updateUserResult = { data: { user: { id: "user-123" } }, error: null };
		state.refreshSessionResult = { data: { user: { id: "user-123" }, session: {} }, error: null };
		state.semestersQueryResult = { data: defaultSemestersRows, error: null };
	});

	it("enables cacheComponents and partialPrefetching in next.config.ts", () => {
		const config = nextConfigModule.default;
		assert.equal(config.cacheComponents, true);
		assert.equal(config.partialPrefetching, true);
	});

	it("awaits io() before reading cookies or constructing Supabase SSR client", async () => {
		let releaseIo!: () => void;
		state.ioGate = new Promise<void>((resolve) => {
			releaseIo = resolve;
		});

		const clientPromise = createServerSupabaseClient();
		await new Promise((resolve) => setTimeout(resolve, 0));

		assert.equal(state.ioCalls, 1);
		assert.equal(state.cookiesCalls, 0);
		assert.equal(state.createServerClientCalls, 0);

		releaseIo();
		await clientPromise;

		assert.deepEqual(state.callOrder, ["io", "cookies", "createServerClient"]);
	});

	it("verifies claims.sub unconditionally and caches queries behind primitive (userId, university) args", async () => {
		// Even when university is passed explicitly, another userId must be rejected
		await assert.rejects(() => queries.getSemesters("other-user", "gcuf_arts"), /Unauthorized/);
		await assert.rejects(
			() => queries.getDashboardStats("other-user", 3.5, "gcuf_arts"),
			/Unauthorized/,
		);
		assert.equal(state.dbCalls.length, 0);

		const semesters = await queries.getSemesters("user-123", "gcuf_arts");
		assert.equal(semesters.length, 1);
		assert.equal(semesters[0].total_credit_hours, 6);
		// Null total_marks from Postgres normalizes to 100 instead of evaluating null <= 0 -> "F"
		assert.equal(semesters[0].subjects[0].letter_grade, "A");
		assert.equal(semesters[0].subjects[0].grade_point, 4);

		const stats = await queries.getDashboardStats("user-123", 3.7, "gcuf_arts");
		assert.equal(stats.semesterCount, 1);
		assert.equal(stats.totalCreditHours, 6);
		assert.equal(stats.targetGpa, 3.7);

		// Verify per-user cacheTag and cacheLife are applied, and service client filters by user_id
		assert.ok(state.cacheTagCalls.some((tags) => tags.includes("user-data:user-123")));
		assert.ok(state.cacheLifeCalls.length >= 1);
		assert.equal(
			state.dbCalls.filter((call) => call.clientKind === "ssr").length,
			0,
			"Cached queries must not read via cookie-bound SSR client",
		);
		const serviceRead = state.dbCalls.find(
			(call) => call.clientKind === "service" && call.table === "semesters",
		);
		assert.ok(serviceRead);
		assert.ok(serviceRead.filters.some(([col, val]) => col === "user_id" && val === "user-123"));
	});

	it("throws instead of caching empty arrays when cached semester read fails", async () => {
		state.semestersQueryResult = { data: null, error: { message: "Connection timeout" } };

		await assert.rejects(() => queries.getSemesters("user-123", "gcuf_arts"), /Connection timeout/);
	});

	it("marks cached query helpers with the 'use cache' directive and never passes cookies into cache functions", () => {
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
		const nameForm = new FormData();
		nameForm.set("name", "Ayesha Khan");
		const nameRes = await auth.updateUserName({}, nameForm);
		assert.equal(nameRes.success, "Name updated successfully");
		assert.deepEqual(state.updateTagCalls, [
			"user-data:user-123",
			"user-data:user-123",
			"user-data:user-123",
		]);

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

		assert.ok(React.isValidElement(result));
		assert.equal(state.getClaimsCalls, 0);
		assert.equal(state.cookiesCalls, 0);
		assert.equal(state.dbCalls.length, 0);

		const childrenArray = React.Children.toArray(result.props.children);
		const suspenseCount = childrenArray.filter(
			(node) => React.isValidElement(node) && node.type === React.Suspense,
		).length;
		assert.ok(
			suspenseCount >= 2,
			"Expected GraduationBanner and TopNav behind Suspense boundaries",
		);
	});

	it("renders Settings, Overview, and Semesters pages behind Suspense and resolves inner sections cleanly", async () => {
		const settingsEl = SettingsPage() as React.ReactElement;
		const overviewEl = DashboardPage() as React.ReactElement;
		const semestersEl = SemestersPage() as React.ReactElement;

		assert.equal(settingsEl.type, React.Suspense);
		assert.equal(overviewEl.type, React.Suspense);
		assert.equal(semestersEl.type, React.Suspense);
		assert.equal(state.getClaimsCalls, 0);
		assert.equal(state.getUserCalls, 0);

		// SettingsContent uses getPrivateClaims() without calling remote getUser() or fetching Semesters/Stats
		await sections.SettingsContent();
		assert.equal(state.getClaimsCalls, 1);
		assert.equal(state.getUserCalls, 0);
		assert.equal(state.dbCalls.length, 0);

		const sessionSource = fs.readFileSync(
			path.join(process.cwd(), "lib/supabase/session.ts"),
			"utf8",
		);
		const sectionsSource = fs.readFileSync(
			path.join(process.cwd(), "components/dashboard/dashboard-sections.tsx"),
			"utf8",
		);
		assert.match(sessionSource, /["']use cache: private["']/);
		assert.match(sectionsSource, /["']use cache: private["']/);

		// DashboardTopNav enforces auth and onboarding and passes user metadata to TopNav
		const topNavEl = (await sections.DashboardTopNav()) as React.ReactElement<{
			userName?: string;
			userEmail?: string;
		}>;
		assert.equal(topNavEl.type, TopNav);
		assert.equal(topNavEl.props.userName, "Ayesha");

		// DashboardGraduationBanner stays hidden before 8 semesters
		assert.equal(await sections.DashboardGraduationBanner(), null);

		// DashboardGraduationBanner renders GraduationBanner once >= 8 semesters and CGPA >= 2.0
		state.semestersQueryResult = {
			data: Array.from({ length: 8 }, (_, idx) => ({
				id: `sem-${idx + 1}`,
				name: `Sem ${idx + 1}`,
				semester_number: idx + 1,
				year: 2025,
				subjects: [
					{
						id: `sub-${idx + 1}`,
						name: "Course",
						obtained_marks: 85,
						total_marks: 100,
						credit_hours: 3,
					},
				],
			})),
			error: null,
		};
		const bannerEl = (await sections.DashboardGraduationBanner()) as React.ReactElement<{
			userName: string;
			cgpa: number;
		}>;
		assert.equal(bannerEl.type, GraduationBanner);
		assert.equal(bannerEl.props.userName, "Ayesha");
		assert.equal(bannerEl.props.cgpa, 4);

		// Unauthenticated / un-onboarded users redirect cleanly
		state.claimsResult = { data: { claims: { sub: "user-123", user_metadata: {} } }, error: null };
		await assert.rejects(() => sections.DashboardTopNav(), /REDIRECT:\/onboarding/);

		state.claimsResult = { data: null, error: null };
		await assert.rejects(() => sections.DashboardTopNav(), /REDIRECT:\/login/);
	});
});
