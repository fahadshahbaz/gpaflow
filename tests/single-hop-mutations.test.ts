import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, it, mock } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??= "sb_publishable_test";
process.env.SUPABASE_SERVICE_ROLE_KEY ??= "sb_service_role_test";

type DbCall = {
	table: string;
	action: string;
	payload?: unknown;
	filters: Array<[string, unknown]>;
};

type RpcCall = {
	fn: string;
	args: Record<string, unknown>;
};

const state = {
	dbCalls: [] as DbCall[],
	rpcCalls: [] as RpcCall[],
	updateUserCalls: [] as Array<Record<string, unknown>>,
	updateTagCalls: [] as string[],
	claimsResult: {
		data: {
			claims: {
				sub: "user-abc",
				email: "student@example.com",
				user_metadata: { university: "gcuf_arts", target_gpa: 3.6 },
			},
		},
		error: null,
	} as {
		data: { claims: Record<string, unknown> } | null;
		error: Error | null;
	},
	rpcHandler: async (
		_fn: string,
		_args: Record<string, unknown>,
	): Promise<{ data: unknown; error: unknown }> => ({
		data: {
			id: "sem-new",
			user_id: "user-abc",
			name: "Fall 2026",
			semester_number: 3,
			year: 2026,
		},
		error: null,
	}),
	tableHandlers: {} as Record<
		string,
		{
			select?: () => Promise<{ data: unknown; error: unknown }>;
			insert?: (payload: unknown) => Promise<{ data?: unknown; error: unknown }>;
			update?: (payload: unknown) => Promise<{ data?: unknown; error: unknown }>;
			delete?: () => Promise<{ data?: unknown; error: unknown }>;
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
		useRouter: () => ({
			push: () => {},
			refresh: () => {},
			back: () => {},
		}),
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
		revalidatePath: () => {},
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
				getClaims: async () => state.claimsResult,
				getUser: async () => ({ data: { user: null }, error: null }),
				updateUser: async (attrs: Record<string, unknown>) => {
					state.updateUserCalls.push(attrs);
					return { data: { user: { id: "user-abc" } }, error: null };
				},
				refreshSession: async () => ({
					data: { user: { id: "user-abc" }, session: {} },
					error: null,
				}),
			},
			from: (table: string) => createQueryBuilder(table),
			rpc: async (fn: string, args: Record<string, unknown>) => {
				state.rpcCalls.push({ fn, args });
				return state.rpcHandler(fn, args);
			},
		}),
	},
});

const mutations = await import("@/lib/supabase/mutations");
const auth = await import("@/lib/supabase/auth");
const gcwuf = await import("@/lib/grading/gcwuf");
const gcuf = await import("@/lib/grading/gcuf");
const optimistic = await import("@/lib/optimistic/dashboard");

describe("Ticket 06: Single-round-trip mutations and validation", () => {
	beforeEach(() => {
		state.dbCalls = [];
		state.rpcCalls = [];
		state.updateUserCalls = [];
		state.updateTagCalls = [];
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
		state.rpcHandler = async () => ({
			data: {
				id: "sem-new",
				user_id: "user-abc",
				name: "Fall 2026",
				semester_number: 3,
				year: 2026,
			},
			error: null,
		});
		state.tableHandlers = {};
	});

	it("createSemester executes via single RPC round-trip without querying max semester_number first", async () => {
		const res = await mutations.createSemester("  Fall 2026  ");

		assert.deepEqual(res, {});
		assert.equal(state.dbCalls.length, 0);
		assert.equal(state.rpcCalls.length, 1);
		assert.equal(state.rpcCalls[0].fn, "create_semester_next");
		assert.equal(state.rpcCalls[0].args.p_name, "Fall 2026");
		assert.equal(typeof state.rpcCalls[0].args.p_year, "number");
		assert.deepEqual(state.updateTagCalls, ["user-data:user-abc"]);
	});

	it("createSemester rejects blank names and returns RPC errors without invalidating cache", async () => {
		const blankRes = await mutations.createSemester("   ");
		assert.equal(blankRes.error, "Semester name is required");
		assert.equal(state.rpcCalls.length, 0);

		state.rpcHandler = async () => ({ data: null, error: { message: "RPC failure" } });
		const failRes = await mutations.createSemester("Fall 2026");
		assert.equal(failRes.error, "RPC failure");
		assert.equal(state.updateTagCalls.length, 0);
	});

	it("updateSemester and deleteSemester execute in a single DB write scoped to user_id and fail cleanly when not found", async () => {
		const updateRes = await mutations.updateSemester("sem-1", "Spring 2027");
		assert.deepEqual(updateRes, {});
		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].table, "semesters");
		assert.equal(state.dbCalls[0].action, "update:single");
		assert.deepEqual(state.dbCalls[0].filters, [
			["id", "sem-1"],
			["user_id", "user-abc"],
		]);

		state.dbCalls = [];
		const deleteRes = await mutations.deleteSemester("sem-1");
		assert.deepEqual(deleteRes, {});
		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].table, "semesters");
		assert.equal(state.dbCalls[0].action, "delete:single");
		assert.deepEqual(state.dbCalls[0].filters, [
			["id", "sem-1"],
			["user_id", "user-abc"],
		]);
		assert.deepEqual(state.updateTagCalls, ["user-data:user-abc", "user-data:user-abc"]);

		// Missing or RLS-rejected rows must return an error and NOT invalidate cache
		state.updateTagCalls = [];
		state.tableHandlers.semesters = {
			update: async () => ({ data: null, error: null }),
			delete: async () => ({ data: null, error: null }),
		};
		assert.equal((await mutations.updateSemester("missing", "Name")).error, "Semester not found");
		assert.equal((await mutations.deleteSemester("missing")).error, "Semester not found");
		assert.equal(state.updateTagCalls.length, 0);
	});

	it("createSubject and deleteSubject execute in a single DB round-trip and support total_marks > 100", async () => {
		const created = await mutations.createSubject("sem-1", {
			name: "Algorithms",
			obtained_marks: 120,
			total_marks: 150,
			credit_hours: 3,
		});

		assert.deepEqual(created, {});
		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].table, "subjects");
		assert.equal(state.dbCalls[0].action, "insert");
		assert.equal((state.dbCalls[0].payload as Record<string, unknown>).letter_grade, "A-");
		assert.equal((state.dbCalls[0].payload as Record<string, unknown>).grade_point, 3.75);

		// Invalid marks exceeding total_marks fail before hitting DB
		state.dbCalls = [];
		const invalidRes = await mutations.createSubject("sem-1", {
			name: "Algorithms",
			obtained_marks: 160,
			total_marks: 150,
			credit_hours: 3,
		});
		assert.equal(invalidRes.error, "Obtained marks cannot exceed total marks");
		assert.equal(state.dbCalls.length, 0);

		state.dbCalls = [];
		const deleted = await mutations.deleteSubject("sub-1", "sem-1");
		assert.deepEqual(deleted, {});
		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].table, "subjects");
		assert.equal(state.dbCalls[0].action, "delete:single");
		assert.deepEqual(state.dbCalls[0].filters, [
			["id", "sub-1"],
			["semester_id", "sem-1"],
		]);
	});

	it("updateSubject recalculates grades in 1 write round-trip with 0 pre-reads when current inputs are supplied", async () => {
		const res = await mutations.updateSubject("sub-1", "sem-1", {
			name: "Distributed Systems",
			obtained_marks: 82,
			total_marks: 100,
			credit_hours: 3,
		});

		assert.deepEqual(res, {});
		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].table, "subjects");
		assert.equal(state.dbCalls[0].action, "update:single");
		assert.equal((state.dbCalls[0].payload as Record<string, unknown>).letter_grade, "A-");
		assert.equal((state.dbCalls[0].payload as Record<string, unknown>).grade_point, 3.85);

		// For NUML, total_marks is always 100 so obtained_marks + credit_hours suffices without pre-read
		state.dbCalls = [];
		state.claimsResult = {
			data: {
				claims: {
					sub: "user-abc",
					user_metadata: { university: "numl" },
				},
			},
			error: null,
		};

		await mutations.updateSubject("sub-1", "sem-1", {
			obtained_marks: 78,
			credit_hours: 3,
		});

		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].table, "subjects");
		assert.equal(state.dbCalls[0].action, "update:single");
		assert.equal((state.dbCalls[0].payload as Record<string, unknown>).letter_grade, "B+");
		assert.equal((state.dbCalls[0].payload as Record<string, unknown>).grade_point, 3.8);
	});

	it("updateSubject validates inputs, handles partial pre-reads, and avoids updateTag on failure", async () => {
		assert.equal(
			(await mutations.updateSubject("sub-1", "sem-1", {})).error,
			"At least one field must be provided",
		);
		assert.equal(
			(await mutations.updateSubject("sub-1", "sem-1", { name: "   " })).error,
			"Subject name is required",
		);
		assert.equal(
			(await mutations.updateSubject("sub-1", "sem-1", { total_marks: 0 })).error,
			"Total marks must be greater than 0",
		);
		assert.equal(
			(
				await mutations.updateSubject("sub-1", "sem-1", {
					obtained_marks: 105,
					total_marks: 100,
					credit_hours: 3,
				})
			).error,
			"Obtained marks cannot exceed total marks",
		);
		assert.equal(state.dbCalls.length, 0);

		// Name-only edit runs in 1 DB write
		await mutations.updateSubject("sub-1", "sem-1", { name: "Compilers" });
		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].action, "update:single");

		// Partial grade edit with missing subject returns error without updating or invalidating
		state.dbCalls = [];
		state.updateTagCalls = [];
		state.tableHandlers.subjects = {
			select: async () => ({ data: null, error: null }),
		};
		const missingRes = await mutations.updateSubject("missing", "sem-1", { obtained_marks: 85 });
		assert.equal(missingRes.error, "Subject not found");
		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.updateTagCalls.length, 0);

		// Partial grade edit with existing subject reads once + updates once
		state.dbCalls = [];
		state.tableHandlers.subjects = {
			select: async () => ({
				data: { obtained_marks: 80, total_marks: 100, credit_hours: 3 },
				error: null,
			}),
			update: async () => ({ data: { id: "sub-1" }, error: null }),
		};

		const partialRes = await mutations.updateSubject("sub-1", "sem-1", { obtained_marks: 85 });
		assert.deepEqual(partialRes, {});
		assert.equal(state.dbCalls.length, 2);
		assert.equal(state.dbCalls[0].action, "select:single");
		assert.equal(state.dbCalls[1].action, "update:single");
		assert.equal((state.dbCalls[1].payload as Record<string, unknown>).letter_grade, "A");
	});

	it("validates updateTargetGpa and updateUniversity inputs cleanly", async () => {
		assert.equal(
			(await auth.updateTargetGpa(Number.NaN)).error,
			"Target GPA must be between 0 and 4",
		);
		assert.equal((await auth.updateTargetGpa(4.5)).error, "Target GPA must be between 0 and 4");
		assert.equal(
			(await auth.updateUniversity("invalid_uni" as "numl")).error,
			"Unsupported university",
		);
		assert.equal(state.updateUserCalls.length, 0);
		assert.equal(state.updateTagCalls.length, 0);
	});

	it("provides SQL migration defining single-hop create_semester_next RPC", () => {
		const sqlPath = path.join(
			process.cwd(),
			"supabase/migrations/001_single_hop_create_semester.sql",
		);
		assert.equal(fs.existsSync(sqlPath), true, "Expected SQL migration file for RPC");
		const sql = fs.readFileSync(sqlPath, "utf8");
		assert.match(sql, /CREATE OR REPLACE FUNCTION\s+public\.create_semester_next/i);
		assert.match(sql, /auth\.uid\(\)/i);
		assert.match(sql, /SECURITY INVOKER/i);
	});
});

describe("Ticket 06: Grading bounds and null total_marks handling", () => {
	it("precomputes credit-hour max keys at module load instead of sorting Object.keys per lookup", () => {
		const source = fs.readFileSync(path.join(process.cwd(), "lib/grading/gcwuf.ts"), "utf8");
		const fnBody = source.slice(source.indexOf("export function getQualityPoints"));
		assert.doesNotMatch(fnBody, /\.sort\(/);
		assert.doesNotMatch(fnBody, /Object\.keys\(/);
	});

	it("returns accurate quality points and grade points at and above max credit-hour caps", () => {
		assert.equal(gcwuf.getQualityPoints(80, 5, 100), 20);
		assert.equal(gcwuf.getQualityPoints(95, 5, 100), 20);
		assert.equal(gcwuf.getQualityPoints(64, 4, 80), 16);
		assert.equal(gcwuf.getQualityPoints(78, 4, 80), 16);
		assert.equal(gcwuf.getQualityPoints(48, 3, 60), 12);
		assert.equal(gcwuf.getQualityPoints(60, 3, 60), 12);
		assert.equal(gcwuf.getQualityPoints(32, 2, 40), 8);
		assert.equal(gcwuf.getQualityPoints(40, 2, 40), 8);
		assert.equal(gcwuf.getQualityPoints(16, 1, 20), 4);
		assert.equal(gcwuf.getQualityPoints(20, 1, 20), 4);
		assert.equal(gcwuf.getQualityPoints(50, 3, 100), 6);
		assert.equal(gcwuf.getQualityPoints(50, 6, 100), 0);
		assert.equal(gcwuf.getQualityPoints(50, 3, 0), 0);
	});

	it("defaults null total_marks to 100 in GCUF grading strategies", () => {
		assert.equal(gcuf.getArtsLetterGrade(85, 3, null), "A");
		assert.equal(gcuf.calculateArtsGradePoint(85, 3, null), 4);
		assert.equal(gcuf.getEngLetterGrade(80, 3, null), "A-");
		assert.equal(gcuf.calculateEngGradePoint(80, 3, null), 3.75);
	});
});

describe("Ticket 06: Optimistic UI state transitions and rollback coordination", () => {
	it("applies optimistic semester and subject mutations with immediate SGPA recalculation", () => {
		let semesters = optimistic.applySemesterOptimisticAction([], {
			type: "add-semester",
			tempId: "optimistic-sem-1",
			name: "Fall 2026",
			year: 2026,
		});
		assert.equal(semesters.length, 1);
		assert.equal(semesters[0].name, "Fall 2026");
		assert.equal(semesters[0].semester_number, 1);
		assert.equal(semesters[0].sgpa, 0);

		semesters = optimistic.applySemesterOptimisticAction(semesters, {
			type: "add-subject",
			semesterId: "optimistic-sem-1",
			tempId: "optimistic-sub-1",
			university: "gcuf_arts",
			subject: {
				name: "Algorithms",
				obtained_marks: 85,
				total_marks: 100,
				credit_hours: 3,
			},
		});
		assert.equal(semesters[0].subjects.length, 1);
		assert.equal(semesters[0].subjects[0].letter_grade, "A");
		assert.equal(semesters[0].subjects[0].grade_point, 4);
		assert.equal(semesters[0].sgpa, 4);
		assert.equal(semesters[0].total_credit_hours, 3);

		semesters = optimistic.applySemesterOptimisticAction(semesters, {
			type: "edit-subject",
			semesterId: "optimistic-sem-1",
			subjectId: "optimistic-sub-1",
			university: "gcuf_arts",
			subject: {
				name: "Algorithms II",
				obtained_marks: 65,
				total_marks: 100,
				credit_hours: 4,
			},
		});
		assert.equal(semesters[0].subjects[0].name, "Algorithms II");
		assert.equal(semesters[0].subjects[0].letter_grade, "B");
		assert.equal(semesters[0].subjects[0].grade_point, 3);
		assert.equal(semesters[0].sgpa, 3);
		assert.equal(semesters[0].total_credit_hours, 4);

		semesters = optimistic.applySemesterOptimisticAction(semesters, {
			type: "edit-semester",
			semesterId: "optimistic-sem-1",
			name: "Fall 2026 Revised",
		});
		assert.equal(semesters[0].name, "Fall 2026 Revised");

		semesters = optimistic.applySemesterOptimisticAction(semesters, {
			type: "delete-subject",
			semesterId: "optimistic-sem-1",
			subjectId: "optimistic-sub-1",
			university: "gcuf_arts",
		});
		assert.equal(semesters[0].subjects.length, 0);
		assert.equal(semesters[0].sgpa, 0);
		assert.equal(semesters[0].total_credit_hours, 0);

		semesters = optimistic.applySemesterOptimisticAction(semesters, {
			type: "delete-semester",
			semesterId: "optimistic-sem-1",
		});
		assert.equal(semesters.length, 0);
	});

	it("validates strict target GPA inputs and executes optimistic rollback on failure", async () => {
		assert.equal(optimistic.parseTargetGpaInput("3.85"), 3.85);
		assert.equal(optimistic.parseTargetGpaInput("3.5abc"), null);
		assert.equal(optimistic.parseTargetGpaInput("-0.1"), null);
		assert.equal(optimistic.parseTargetGpaInput("4.1"), null);

		const achieved = optimistic.computeTargetGpaProgress(3.8, 3.7);
		assert.equal(achieved.isTargetMet, true);
		assert.equal(achieved.percentageToTarget, 100);
		assert.equal(achieved.pointsNeeded, 0);

		const inProgress = optimistic.computeTargetGpaProgress(3.2, 3.8);
		assert.equal(inProgress.isTargetMet, false);
		assert.ok(Math.abs(inProgress.percentageToTarget - (3.2 / 3.8) * 100) < 0.001);
		assert.ok(Math.abs(inProgress.pointsNeeded - 0.6) < 0.001);

		// Simulate optimistic execution + rollback when server returns { error }
		const events: string[] = [];
		let displayedError: string | null = null;
		const ok = await optimistic.runOptimisticAction({
			applyOptimistic: () => events.push("optimistic-applied"),
			mutate: async () => ({ error: "Database permission denied" }),
			fallbackError: "Fallback",
			onError: (msg) => {
				displayedError = msg;
				events.push("rolled-back-with-error");
			},
		});
		assert.equal(ok, false);
		assert.deepEqual(events, ["optimistic-applied", "rolled-back-with-error"]);
		assert.equal(displayedError, "Database permission denied");

		// Simulate optimistic execution when server action rejects
		displayedError = null;
		const rejectedOk = await optimistic.runOptimisticAction({
			applyOptimistic: () => {},
			mutate: async () => {
				throw new Error("Network disconnected");
			},
			fallbackError: "Fallback",
			onError: (msg) => {
				displayedError = msg;
			},
		});
		assert.equal(rejectedOk, false);
		assert.equal(displayedError, "Network disconnected");
	});

	it("renders SemestersWorkspace and StatsCards cleanly", async () => {
		const { SemestersWorkspace } = await import("@/components/dashboard/semesters-workspace");
		const { StatsCards } = await import("@/components/dashboard/stats-cards");

		const sampleSemesters = [
			{
				id: "sem-1",
				name: "Fall 2025",
				semester_number: 1,
				year: 2025,
				sgpa: 3.75,
				total_credit_hours: 3,
				subjects: [
					{
						id: "sub-1",
						name: "Algorithms",
						obtained_marks: 85,
						total_marks: 100,
						credit_hours: 3,
						grade_point: 4,
						letter_grade: "A",
					},
				],
			},
		];

		const workspaceHtml = renderToStaticMarkup(
			createElement(SemestersWorkspace, {
				semesters: sampleSemesters,
				university: "gcuf_arts",
			}),
		);
		assert.match(workspaceHtml, /Fall 2025/);
		assert.match(workspaceHtml, /1 semester • Your semester-wise performance/);
		assert.match(workspaceHtml, /3\.75 SGPA/);
		assert.match(workspaceHtml, /Algorithms/);

		const statsHtml = renderToStaticMarkup(
			createElement(StatsCards, {
				cgpa: 3.75,
				totalCreditHours: 3,
				semesterCount: 1,
				targetGpa: 3.9,
				semesters: sampleSemesters,
			}),
		);
		assert.match(statsHtml, /3\.75/);
		assert.match(statsHtml, /3\.90/);
		assert.match(statsHtml, /0\.15<\/span> points needed/);
	});
});
