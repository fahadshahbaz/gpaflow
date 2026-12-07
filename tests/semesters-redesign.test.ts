import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??= "sb_publishable_test";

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
		usePathname: () => "/dashboard/semesters",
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
		updateTag: () => {},
	},
});

const { SemestersWorkspace } = await import("@/components/dashboard/semesters-workspace");
const { SemestersSkeletonContent } = await import("@/components/dashboard/semesters-skeleton");

describe("Semesters clean minimal layout", () => {
	it("renders SemestersWorkspace matching Settings max-w-4xl flat design without skeuomorphic wrapper", () => {
		const html = renderToStaticMarkup(
			createElement(SemestersWorkspace, {
				university: "gcuf_arts",
				semesters: [
					{
						id: "sem-1",
						name: "Fall 2025",
						semester_number: 1,
						year: 2025,
						sgpa: 3.5,
						total_credit_hours: 3,
						subjects: [
							{
								id: "sub-1",
								name: "Calculus",
								obtained_marks: 78,
								total_marks: 100,
								credit_hours: 3,
								grade_point: 3.65,
								letter_grade: "B+",
							},
						],
					},
					{
						id: "sem-2",
						name: "Spring 2026",
						semester_number: 2,
						year: 2026,
						sgpa: 4.0,
						total_credit_hours: 3,
						subjects: [
							{
								id: "sub-2",
								name: "Algorithms",
								obtained_marks: 85,
								total_marks: 100,
								credit_hours: 3,
								grade_point: 4.0,
								letter_grade: "A",
							},
						],
					},
				],
			}),
		);

		assert.match(html, /max-w-4xl/);
		assert.doesNotMatch(html, /Academic Records/);
		assert.doesNotMatch(html, /card-skeuo/);
		assert.doesNotMatch(html, /bg-\[#f8fafc\]/);
		assert.match(html, /Your semester-wise performance/);
		assert.doesNotMatch(html, /\d+ semesters? •/);
		assert.match(html, /data-open="false"/);
		assert.match(html, /data-open="true"/);
		assert.match(html, /scroll-mt-24/);
		assert.match(html, />Subject<\/th>/);
		assert.match(html, /overflow-x-auto/);
		assert.match(html, /break-words/);
		assert.match(html, /85 \/ 100/);
		assert.match(html, /4\.00/);
		assert.match(html, /Edit Algorithms/);
		assert.match(html, /Delete Algorithms/);
	});

	it("renders GCWUF omitted total_marks as credit_hours * 20 and clean skeleton", () => {
		const gcwufHtml = renderToStaticMarkup(
			createElement(SemestersWorkspace, {
				university: "gcwuf",
				semesters: [
					{
						id: "sem-1",
						name: "Semester 1",
						semester_number: 1,
						year: 2026,
						sgpa: 4.0,
						total_credit_hours: 3,
						subjects: [
							{
								id: "sub-1",
								name: "Discrete Math",
								obtained_marks: 50,
								credit_hours: 3,
								grade_point: 4.0,
								letter_grade: "A",
							},
						],
					},
				],
			}),
		);

		assert.match(gcwufHtml, /50 \/ 60/);

		const skeletonHtml = renderToStaticMarkup(createElement(SemestersSkeletonContent));
		assert.match(skeletonHtml, /max-w-4xl/);
		assert.doesNotMatch(skeletonHtml, /max-w-\[1600px\]/);
	});

	it("keeps accordion grids constrained and hides mobile nav above md breakpoint", async () => {
		const { readFileSync } = await import("node:fs");
		const css = readFileSync("app/globals.css", "utf8");
		assert.match(
			css,
			/@layer components\s*\{[\s\S]*\.t-acc-panel\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
		);

		const { TopNav } = await import("@/components/top-nav");
		const navHtml = renderToStaticMarkup(createElement(TopNav, { userName: "Test User" }));
		assert.match(navHtml, /t-acc-panel w-full md:hidden/);
	});

	it("keeps Semesters dialogs aligned with 10px-14px radii instead of pill corners", async () => {
		const { readFileSync } = await import("node:fs");
		for (const file of [
			"components/ui/dialog.tsx",
			"components/ui/alert-dialog.tsx",
			"components/dashboard/add-semester-dialog.tsx",
			"components/dashboard/edit-semester-dialog.tsx",
			"components/dashboard/delete-semester-dialog.tsx",
			"components/dashboard/add-subject-dialog.tsx",
			"components/dashboard/edit-subject-dialog.tsx",
			"components/dashboard/delete-subject-dialog.tsx",
		]) {
			const src = readFileSync(file, "utf8");
			assert.doesNotMatch(src, /rounded-(?:xl|2xl)/, `Unexpected pill radius in ${file}`);
		}
	});
});
