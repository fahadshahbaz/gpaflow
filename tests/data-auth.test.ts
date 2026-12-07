import assert from "node:assert/strict";
import { beforeEach, describe, it, mock } from "node:test";
import { NextRequest } from "next/server";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??= "sb_publishable_test";
process.env.SUPABASE_SERVICE_ROLE_KEY ??= "sb_service_role_test";

type ClaimsResult = {
	data: { claims: Record<string, unknown> } | null;
	error: Error | null;
};

type DbCall = {
	table: string;
	action: string;
	payload?: unknown;
	filters: Array<[string, unknown]>;
};

const state = {
	getClaimsCalls: 0,
	getUserCalls: 0,
	revalidateCalls: [] as string[],
	updateTagCalls: [] as string[],
	dbCalls: [] as DbCall[],
	rpcCalls: [] as Array<{ fn: string; args: Record<string, unknown> }>,
	claimsResult: { data: null, error: null } as ClaimsResult,
	exchangeResult: {
		data: {
			user: null as Record<string, unknown> | null,
			session: null as Record<string, unknown> | null,
		},
		error: null as Error | null,
	},
	tableHandlers: {} as Record<
		string,
		{
			select?: () => Promise<{ data: unknown; error: unknown }>;
			insert?: (payload: unknown) => Promise<{ error: unknown }>;
			update?: (payload: unknown) => Promise<{ error: unknown }>;
			delete?: () => Promise<{ error: unknown }>;
		}
	>,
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
			throw new Error(`REDIRECT:${url}`);
		},
	},
});

mock.module("next/cache", {
	namedExports: {
		io: async () => {},
		cacheTag: () => {},
		cacheLife: () => {},
		updateTag: (tag: string) => {
			state.updateTagCalls.push(tag);
		},
		revalidatePath: (path: string) => {
			state.revalidateCalls.push(path);
		},
	},
});

function createQueryBuilder(table: string) {
	const filters: Array<[string, unknown]> = [];
	let mode: "select" | "insert" | "update" | "delete" = "select";
	let payload: unknown;
	let singleMode = false;

	const execute = async () => {
		const action = singleMode ? `${mode}:single` : mode;
		state.dbCalls.push({ table, action, payload, filters: [...filters] });
		if (mode === "insert") {
			return (
				state.tableHandlers[table]?.insert?.(payload) ?? { data: { id: "new-id" }, error: null }
			);
		}
		if (mode === "update") {
			return (
				state.tableHandlers[table]?.update?.(payload) ?? { data: { id: "row-1" }, error: null }
			);
		}
		if (mode === "delete") {
			return state.tableHandlers[table]?.delete?.() ?? { data: { id: "row-1" }, error: null };
		}
		return (
			(await state.tableHandlers[table]?.select?.()) ?? {
				data: singleMode ? null : [],
				error: null,
			}
		);
	};

	// Defer execution one microtask so chained .eq/.order/.limit/.single calls finish first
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
		createServerClient: () => ({
			auth: {
				getClaims: async () => {
					state.getClaimsCalls++;
					return state.claimsResult;
				},
				getUser: async () => {
					state.getUserCalls++;
					return { data: { user: null }, error: null };
				},
				exchangeCodeForSession: async () => state.exchangeResult,
			},
			from: (table: string) => createQueryBuilder(table),
			rpc: async (fn: string, args: Record<string, unknown>) => {
				state.rpcCalls.push({ fn, args });
				return {
					data: {
						id: "sem-3",
						user_id: "user-abc",
						name: args.p_name,
						semester_number: 3,
						year: args.p_year,
					},
					error: null,
				};
			},
		}),
	},
});

mock.module("@supabase/supabase-js", {
	namedExports: {
		createClient: () => ({
			from: (table: string) => createQueryBuilder(table),
			rpc: async (fn: string, args: Record<string, unknown>) => {
				state.rpcCalls.push({ fn, args });
				return {
					data: {
						id: "sem-3",
						user_id: "user-abc",
						name: args.p_name,
						semester_number: 3,
						year: args.p_year,
					},
					error: null,
				};
			},
		}),
	},
});

const queries = await import("@/lib/supabase/queries");
const mutations = await import("@/lib/supabase/mutations");
const callbackRoute = await import("@/app/api/auth/callback/route");

describe("queries and mutations claims boundary", () => {
	beforeEach(() => {
		state.getClaimsCalls = 0;
		state.getUserCalls = 0;
		state.revalidateCalls = [];
		state.updateTagCalls = [];
		state.dbCalls = [];
		state.rpcCalls = [];
		state.claimsResult = {
			data: {
				claims: {
					sub: "user-abc",
					email: "student@example.com",
					user_metadata: { university: "gcuf_arts", target_gpa: 3.6 },
				},
			},
			error: null,
		};
		state.exchangeResult = { data: { user: null, session: null }, error: null };
		state.tableHandlers = {};
	});

	it("getSemesters and getDashboardStats read university from getClaims without calling getUser", async () => {
		state.tableHandlers.semesters = {
			select: async () => ({
				data: [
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
						],
					},
				],
				error: null,
			}),
		};

		const stats = await queries.getDashboardStats("user-abc", 3.6);

		assert.equal(stats.cgpa, 4);
		assert.equal(stats.totalCreditHours, 3);
		assert.equal(stats.semesterCount, 1);
		assert.equal(stats.targetGpa, 3.6);
		assert.ok(state.getClaimsCalls >= 1);
		assert.equal(state.getUserCalls, 0);
	});

	it("createSemester authenticates via getClaims and executes single-hop RPC", async () => {
		await mutations.createSemester("Spring 2026");

		assert.equal(state.dbCalls.length, 0);
		assert.equal(state.rpcCalls.length, 1);
		assert.equal(state.rpcCalls[0].fn, "create_semester_next");
		assert.equal(state.rpcCalls[0].args.p_name, "Spring 2026");
		assert.deepEqual(state.revalidateCalls, []);
		assert.deepEqual(state.updateTagCalls, ["user-data:user-abc"]);
		assert.equal(state.getUserCalls, 0);
	});

	it("createSubject uses claims.sub and claims.user_metadata.university without calling getUser", async () => {
		state.tableHandlers.subjects = {
			insert: async () => ({ error: null }),
		};

		await mutations.createSubject("sem-1", {
			name: "Operating Systems",
			obtained_marks: 85,
			total_marks: 100,
			credit_hours: 3,
		});

		assert.equal(state.dbCalls.length, 1);
		const insertCall = state.dbCalls.find((c) => c.table === "subjects" && c.action === "insert");
		assert.ok(insertCall);
		assert.equal((insertCall.payload as Record<string, unknown>).letter_grade, "A");
		assert.equal((insertCall.payload as Record<string, unknown>).grade_point, 4);
		assert.equal(state.getUserCalls, 0);
	});

	it("mutations return Unauthorized error when getClaims returns null", async () => {
		state.claimsResult = { data: null, error: null };

		assert.equal((await mutations.createSemester("Fall")).error, "Unauthorized");
		assert.equal((await mutations.updateSemester("sem-1", "Renamed")).error, "Unauthorized");
		assert.equal((await mutations.deleteSemester("sem-1")).error, "Unauthorized");
		assert.equal(
			(
				await mutations.createSubject("sem-1", {
					name: "Math",
					obtained_marks: 80,
					credit_hours: 3,
				})
			).error,
			"Unauthorized",
		);
		assert.equal(
			(await mutations.updateSubject("sub-1", "sem-1", { name: "Physics" })).error,
			"Unauthorized",
		);
		assert.equal((await mutations.deleteSubject("sub-1", "sem-1")).error, "Unauthorized");
		await assert.rejects(() => queries.getSemesters("user-abc", "gcuf_arts"), /Unauthorized/);
		assert.equal(state.getUserCalls, 0);
	});

	it("OAuth callback redirects using exchangeCodeForSession user without calling getUser", async () => {
		state.exchangeResult = {
			data: {
				user: { id: "user-abc", user_metadata: { university: "numl" } },
				session: {},
			},
			error: null,
		};

		const res = await callbackRoute.GET(
			new NextRequest("https://gpaflow.app/api/auth/callback?code=pkce-code"),
		);

		assert.equal(res.status, 307);
		assert.equal(new URL(res.headers.get("location")!).pathname, "/dashboard");
		assert.equal(state.getUserCalls, 0);
	});

	it("OAuth callback routes new users without university metadata to /onboarding", async () => {
		state.exchangeResult = {
			data: {
				user: { id: "user-abc", user_metadata: {} },
				session: {},
			},
			error: null,
		};

		const res = await callbackRoute.GET(
			new NextRequest("https://gpaflow.app/api/auth/callback?code=pkce-code"),
		);

		assert.equal(res.status, 307);
		assert.equal(new URL(res.headers.get("location")!).pathname, "/onboarding");
		assert.equal(state.getUserCalls, 0);
	});
});
