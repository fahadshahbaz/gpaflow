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
		useRouter: () => ({
			push: () => {},
			refresh: () => {},
			back: () => {},
		}),
	},
});

mock.module("next/cache", {
	namedExports: {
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
			return state.tableHandlers[table]?.insert?.(payload) ?? { error: null };
		}
		if (mode === "update") {
			return state.tableHandlers[table]?.update?.(payload) ?? { error: null };
		}
		if (mode === "delete") {
			return state.tableHandlers[table]?.delete?.() ?? { error: null };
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
				getClaims: async () => state.claimsResult,
				getUser: async () => ({ data: { user: null }, error: null }),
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
const gcwuf = await import("@/lib/grading/gcwuf");

describe("Ticket 06: Single-round-trip mutations", () => {
	beforeEach(() => {
		state.dbCalls = [];
		state.rpcCalls = [];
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
		state.tableHandlers = {};
	});

	it("createSemester executes via single RPC round-trip without querying max semester_number first", async () => {
		await mutations.createSemester("  Fall 2026  ");

		assert.equal(state.dbCalls.length, 0);
		assert.equal(state.rpcCalls.length, 1);
		assert.equal(state.rpcCalls[0].fn, "create_semester_next");
		assert.equal(state.rpcCalls[0].args.p_name, "Fall 2026");
		assert.equal(typeof state.rpcCalls[0].args.p_year, "number");
		assert.deepEqual(state.updateTagCalls, ["user-data:user-abc"]);
	});

	it("updateSemester and deleteSemester execute in a single DB write scoped to user_id", async () => {
		await mutations.updateSemester("sem-1", "Spring 2027");
		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].table, "semesters");
		assert.equal(state.dbCalls[0].action, "update");
		assert.deepEqual(state.dbCalls[0].filters, [
			["id", "sem-1"],
			["user_id", "user-abc"],
		]);

		state.dbCalls = [];
		await mutations.deleteSemester("sem-1");
		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].table, "semesters");
		assert.equal(state.dbCalls[0].action, "delete");
		assert.deepEqual(state.dbCalls[0].filters, [
			["id", "sem-1"],
			["user_id", "user-abc"],
		]);
		assert.deepEqual(state.updateTagCalls, ["user-data:user-abc", "user-data:user-abc"]);
	});

	it("createSubject and deleteSubject execute in a single DB round-trip enforced by RLS without semester pre-check", async () => {
		await mutations.createSubject("sem-1", {
			name: "Algorithms",
			obtained_marks: 85,
			total_marks: 100,
			credit_hours: 3,
		});

		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].table, "subjects");
		assert.equal(state.dbCalls[0].action, "insert");
		assert.equal((state.dbCalls[0].payload as Record<string, unknown>).letter_grade, "A");
		assert.equal((state.dbCalls[0].payload as Record<string, unknown>).grade_point, 4);

		state.dbCalls = [];
		await mutations.deleteSubject("sub-1", "sem-1");

		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].table, "subjects");
		assert.equal(state.dbCalls[0].action, "delete");
		assert.deepEqual(state.dbCalls[0].filters, [
			["id", "sub-1"],
			["semester_id", "sem-1"],
		]);
	});

	it("updateSubject recalculates grades in 1 write round-trip with 0 pre-reads when current inputs are supplied", async () => {
		await mutations.updateSubject("sub-1", "sem-1", {
			name: "Distributed Systems",
			obtained_marks: 82,
			total_marks: 100,
			credit_hours: 3,
		});

		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].table, "subjects");
		assert.equal(state.dbCalls[0].action, "update");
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
		assert.equal(state.dbCalls[0].action, "update");
		assert.equal((state.dbCalls[0].payload as Record<string, unknown>).letter_grade, "B+");
		assert.equal((state.dbCalls[0].payload as Record<string, unknown>).grade_point, 3.8);
	});

	it("updateSubject updates name-only in 1 round-trip and only pre-reads existing subject on partial grade edits", async () => {
		await mutations.updateSubject("sub-1", "sem-1", { name: "Compilers" });
		assert.equal(state.dbCalls.length, 1);
		assert.equal(state.dbCalls[0].action, "update");

		state.dbCalls = [];
		state.tableHandlers.subjects = {
			select: async () => ({
				data: { obtained_marks: 80, total_marks: 100, credit_hours: 3 },
				error: null,
			}),
			update: async () => ({ error: null }),
		};

		await mutations.updateSubject("sub-1", "sem-1", { obtained_marks: 85 });

		// No semesters pre-check, only 1 subjects pre-read + 1 subjects update
		assert.equal(state.dbCalls.length, 2);
		assert.equal(state.dbCalls[0].table, "subjects");
		assert.equal(state.dbCalls[0].action, "select:single");
		assert.equal(state.dbCalls[1].table, "subjects");
		assert.equal(state.dbCalls[1].action, "update");
		assert.equal((state.dbCalls[1].payload as Record<string, unknown>).letter_grade, "A");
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

describe("Ticket 06: GCWUF precomputed grading bounds", () => {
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
		assert.equal(gcwuf.getQualityPoints(50, 3, 100), 6); // 50/100 normalized to 30/60 -> 6.0 QP
		assert.equal(gcwuf.getQualityPoints(50, 6, 100), 0); // unsupported credit hour
		assert.equal(gcwuf.getQualityPoints(50, 3, 0), 0); // zero total marks
	});
});

describe("Ticket 06: Optimistic UI state transitions and rollback support", () => {
	it("applies optimistic semester and subject mutations with immediate SGPA recalculation", async () => {
		const optimistic = await import("@/lib/optimistic/dashboard");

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

	it("computes optimistic target GPA progress and points needed cleanly", async () => {
		const optimistic = await import("@/lib/optimistic/dashboard");

		const achieved = optimistic.computeTargetGpaProgress(3.8, 3.7);
		assert.equal(achieved.isTargetMet, true);
		assert.equal(achieved.percentageToTarget, 100);
		assert.equal(achieved.pointsNeeded, 0);

		const inProgress = optimistic.computeTargetGpaProgress(3.2, 3.8);
		assert.equal(inProgress.isTargetMet, false);
		assert.ok(Math.abs(inProgress.percentageToTarget - (3.2 / 3.8) * 100) < 0.001);
		assert.ok(Math.abs(inProgress.pointsNeeded - 0.6) < 0.001);
	});

	it("renders SemestersWorkspace and StatsCards cleanly with useOptimistic and error rollback boundaries", async () => {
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

		const workspaceSource = fs.readFileSync(
			path.join(process.cwd(), "components/dashboard/semesters-workspace.tsx"),
			"utf8",
		);
		const statsSource = fs.readFileSync(
			path.join(process.cwd(), "components/dashboard/stats-cards.tsx"),
			"utf8",
		);
		assert.match(workspaceSource, /useOptimistic/);
		assert.match(workspaceSource, /role="alert"/);
		assert.match(statsSource, /useOptimistic/);
		assert.match(statsSource, /role="alert"/);
	});
});
