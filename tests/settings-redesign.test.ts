import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UNIVERSITY_POLICIES, UNIVERSITY_POLICY_MAP } from "@/lib/grading/policies";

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

const { SettingsForm } = await import("@/components/dashboard/settings-form");
const { AcademicTab } = await import("@/components/dashboard/settings/academic-tab");
const { GradingGuideTab } = await import("@/components/dashboard/settings/grading-guide-tab");

describe("Settings redesign", () => {
	it("exposes policy metadata for all four supported universities", () => {
		assert.equal(UNIVERSITY_POLICIES.length, 4);
		assert.ok(UNIVERSITY_POLICY_MAP.numl.gradeTable.length >= 9);
		assert.equal(UNIVERSITY_POLICY_MAP.gcwuf.passMark, "40%");
		assert.equal(UNIVERSITY_POLICY_MAP.gcuf_arts.maxCredits, 6);
		assert.equal(UNIVERSITY_POLICY_MAP.gcuf_eng.passMark, "55%");
	});

	it("renders SettingsForm with 3 tabs and General tab without avatar badge and with disabled Save button", () => {
		const html = renderToStaticMarkup(
			createElement(SettingsForm, {
				initialName: "Ayesha",
				initialEmail: "student@numl.edu.pk",
				initialUniversity: "gcuf_arts",
				initialTargetGpa: 3.7,
			}),
		);

		assert.match(html, /Settings/);
		assert.match(html, /General/);
		assert.match(html, /Academic/);
		assert.match(html, /Grading Guide/);
		assert.doesNotMatch(html, /settings-tab-data/);
		assert.match(html, /Display name/);
		assert.match(html, /Email address/);
		assert.match(html, /Graduation banner/);
		assert.match(html, /\[scrollbar-width:none\]/);
		assert.match(html, /disabled=""[^>]*>Save changes<\/button>/);
		assert.doesNotMatch(html, /rounded-full border border-blue-500/);
		assert.doesNotMatch(html, /Account &amp; Security/);
		assert.doesNotMatch(html, /Dark Mode/);
		assert.doesNotMatch(html, /[—–]/);
	});

	it("renders AcademicTab dropdown and GradingGuideTab cleanly", () => {
		const academicHtml = renderToStaticMarkup(
			createElement(AcademicTab, {
				initialUniversity: "gcwuf",
				initialTargetGpa: 3.5,
			}),
		);
		assert.match(academicHtml, /id="settings-university"/);
		assert.match(academicHtml, /role="combobox"/);
		assert.doesNotMatch(academicHtml, /NUML \(National University/);
		assert.match(academicHtml, /Target GPA/);
		assert.match(academicHtml, /How tracking works/);
		assert.equal((academicHtml.match(/Save changes/g) ?? []).length, 1);
		assert.match(academicHtml, /disabled=""[^>]*>Save changes<\/button>/);
		assert.doesNotMatch(academicHtml, /[—–]/);

		const gradingHtml = renderToStaticMarkup(
			createElement(GradingGuideTab, { activeUniversity: "gcuf_eng" }),
		);
		assert.match(gradingHtml, /University policy/);
		assert.match(gradingHtml, /bg-emerald-500/);
		assert.doesNotMatch(gradingHtml, />Yours</);
		assert.match(gradingHtml, /Grade Point \(GP\)/);
		assert.match(gradingHtml, /55%/);
		assert.match(gradingHtml, /Calculation formulas/);
		assert.doesNotMatch(gradingHtml, /\/supported-universities/);
		assert.doesNotMatch(gradingHtml, /[—–]/);
	});
});
