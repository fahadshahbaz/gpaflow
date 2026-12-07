import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Semester } from "@/types/grading";

const model = await import("@/components/dashboard/gpa-trend-chart-model");
const { GPATrendChart } = await import("@/components/dashboard/gpa-trend-chart");

function makeSemester(
	index: number,
	name: string,
	sgpa: number,
	totalCreditHours: number,
): Semester {
	return {
		id: `sem-${index}`,
		name,
		semester_number: index,
		year: 2024 + Math.floor((index - 1) / 2),
		sgpa,
		total_credit_hours: totalCreditHours,
		subjects: [],
	};
}

const eightSemesters: Semester[] = [
	makeSemester(1, "Fall 2022", 3.2, 15),
	makeSemester(2, "Spring 2023", 3.6, 15),
	makeSemester(3, "Fall 2023", 3.5, 18),
	makeSemester(4, "Spring 2024", 3.8, 16),
	makeSemester(5, "Fall 2024", 3.4, 15),
	makeSemester(6, "Spring 2025", 3.9, 17),
	makeSemester(7, "Fall 2025", 3.7, 15),
	makeSemester(8, "Spring 2026", 4.0, 12),
];

describe("GPA trend chart model", () => {
	it("computes S1-S8 labels, cumulative weighted CGPA, and bar geometry", () => {
		assert.deepEqual(model.buildGpaTrendPoints([]), []);

		// Worked example:
		// S1: 3.20 * 15 = 48.0 / 15 = 3.20
		// S2: (48.0 + 3.60 * 15) = 102.0 / 30 = 3.40
		// S3: (102.0 + 3.50 * 18) = 165.0 / 48 = 3.4375 -> 3.44
		const points = model.buildGpaTrendPoints(eightSemesters);
		assert.equal(points.length, 8);
		assert.equal(points[0].name, "S1");
		assert.equal(points[0].semester, "Fall 2022");
		assert.equal(points[0].sgpa, 3.2);
		assert.equal(points[0].cgpa, 3.2);

		assert.equal(points[1].name, "S2");
		assert.equal(points[1].cgpa, 3.4);

		assert.equal(points[2].name, "S3");
		assert.equal(points[2].cgpa, 3.44);

		assert.equal(points[7].name, "S8");
		assert.equal(points[7].sgpa, 4.0);
		assert.equal(points[7].centerPct, 93.75);
		assert.ok(points[7].heightPct > 97 && points[7].heightPct < 98);
	});

	it("handles zero-credit and zero-SGPA edge cases without NaN", () => {
		const points = model.buildGpaTrendPoints([makeSemester(1, "Empty Sem", 0, 0)]);
		assert.equal(points.length, 1);
		assert.equal(points[0].sgpa, 0);
		assert.equal(points[0].cgpa, 0);
		assert.equal(points[0].heightPct, 0);
		assert.equal(points[0].centerPct, 50);
	});

	it("builds a closed SVG connector area path only when 2 or more semesters exist", () => {
		assert.equal(model.buildConnectorAreaPath([]), "");
		assert.equal(model.buildConnectorAreaPath(model.buildGpaTrendPoints([eightSemesters[0]])), "");

		const pathData = model.buildConnectorAreaPath(
			model.buildGpaTrendPoints(eightSemesters.slice(0, 3)),
		);
		assert.match(pathData, /^M [\d.]+,120 L /);
		assert.match(pathData, / L [\d.]+,120 Z$/);
	});

	it("emphasizes latest bar when idle and dims inactive bars when a bar is hovered or focused", () => {
		const idleEarlier = model.getBarPresentation(0, 4, null);
		const idleLatest = model.getBarPresentation(3, 4, null);
		assert.equal(idleEarlier.isLatest, false);
		assert.equal(idleEarlier.opacity, 0.45);
		assert.equal(idleLatest.isLatest, true);
		assert.equal(idleLatest.opacity, 1);

		const focused = model.getBarPresentation(1, 4, 1);
		const dimmed = model.getBarPresentation(3, 4, 1);
		assert.equal(focused.isActive, true);
		assert.equal(focused.opacity, 1);
		assert.equal(focused.useFadedGradient, false);

		assert.equal(dimmed.isActive, false);
		assert.equal(dimmed.isDimmed, true);
		assert.equal(dimmed.opacity, 0.55);
		assert.equal(dimmed.labelOpacity, 0.45);
		assert.equal(dimmed.useFadedGradient, true);
	});

	it("clamps tall-bar tooltip elevation and aligns edge-bar pills inside bounds", () => {
		const points = model.buildGpaTrendPoints(eightSemesters);
		const leftEdge = model.getTooltipPlacement(points[0]);
		const middle = model.getTooltipPlacement(points[4]);
		const rightEdge = model.getTooltipPlacement(points[7]);

		assert.equal(leftEdge.align, "left");
		assert.equal(leftEdge.pointerLeftPct, 6.25);
		assert.equal(leftEdge.bottomPct, 62);

		assert.equal(middle.align, "center");
		assert.equal(middle.pointerLeftPct, 56.25);

		assert.equal(rightEdge.align, "right");
		assert.equal(rightEdge.pointerLeftPct, 93.75);
		assert.equal(rightEdge.bottomPct, 62);

		const lowBarPoints = model.buildGpaTrendPoints([makeSemester(1, "Low", 1.8, 15)]);
		const lowPlacement = model.getTooltipPlacement(lowBarPoints[0]);
		assert.equal(lowPlacement.align, "center");
		assert.ok(lowPlacement.bottomPct < 45);

		const twoSemPoints = model.buildGpaTrendPoints(eightSemesters.slice(0, 2));
		assert.equal(model.getTooltipPlacement(twoSemPoints[0]).align, "left");
		assert.equal(model.getTooltipPlacement(twoSemPoints[1]).align, "right");
	});

	it("handles desktop hover, touch tap toggle without focus race, keyboard focus, escape, and blur", () => {
		let active: number | null = null;

		active = model.reduceChartActiveIndex(active, {
			type: "pointerEnter",
			index: 2,
			pointerType: "mouse",
		});
		assert.equal(active, 2);

		active = model.reduceChartActiveIndex(active, { type: "pointerLeave", pointerType: "mouse" });
		assert.equal(active, null);

		// Touch browsers dispatch pointerEnter -> touch-induced focus -> click; first tap must still open
		active = model.reduceChartActiveIndex(active, {
			type: "pointerEnter",
			index: 1,
			pointerType: "touch",
		});
		assert.equal(active, null);
		active = model.reduceChartActiveIndex(active, { type: "focus", index: 1, isTouch: true });
		assert.equal(active, null);
		active = model.reduceChartActiveIndex(active, { type: "click", index: 1, isTouchTap: true });
		assert.equal(active, 1);
		active = model.reduceChartActiveIndex(active, { type: "click", index: 1, isTouchTap: true });
		assert.equal(active, null);

		active = model.reduceChartActiveIndex(active, { type: "focus", index: 3, isTouch: false });
		assert.equal(active, 3);
		active = model.reduceChartActiveIndex(active, { type: "escape" });
		assert.equal(active, null);

		active = model.reduceChartActiveIndex(2, { type: "blur" });
		assert.equal(active, null);
	});
});

describe("GPATrendChart component and zero-recharts dependency boundary", () => {
	it("renders empty-state preview with valid numeric SVG coordinates when no semesters exist", () => {
		const html = renderToStaticMarkup(createElement(GPATrendChart, { semesters: [] }));

		assert.match(html, /GPA Progression/);
		assert.match(html, /No Academic Data Yet/);
		assert.match(html, /Decorative Mock Chart Path/);
		assert.match(html, /<svg[^>]*viewBox="0 0 100 100"/);
		assert.doesNotMatch(html, /<path[^>]*d="[^"]*%/);
	});

	it("renders native HTML S1-S8 slotted hatched bars and accessible labels without recharts", () => {
		const html = renderToStaticMarkup(
			createElement(GPATrendChart, { semesters: eightSemesters, targetGpa: 3.8 }),
		);

		assert.match(html, /GPA Progression/);
		for (let i = 1; i <= 8; i++) {
			assert.match(html, new RegExp(`>S${i}<`));
		}
		assert.match(html, /repeating-linear-gradient/);
		assert.match(html, /rounded-\[12px\]/);
		assert.match(html, /Fall 2022 \(S1\): SGPA 3\.20, CGPA 3\.20/);
		assert.match(html, /Spring 2026 \(S8\): SGPA 4\.00, CGPA /);
		assert.match(html, /<button[^>]*type="button"/);
		assert.doesNotMatch(html, /recharts/i);
	});

	it("renders interactive tooltip pill, active bar highlight, dimmed bars, and edge-safe alignment", () => {
		const leftEdgeHtml = renderToStaticMarkup(
			createElement(GPATrendChart, { semesters: eightSemesters, defaultActiveIndex: 0 }),
		);

		assert.match(leftEdgeHtml, /role="tooltip"/);
		assert.match(leftEdgeHtml, /aria-describedby="/);
		assert.match(leftEdgeHtml, /Fall 2022/);
		assert.match(leftEdgeHtml, /SGPA:<\/span><span[^>]*>3\.20<\/span>/);
		assert.match(leftEdgeHtml, /CGPA:<\/span><span[^>]*>3\.20<\/span>/);
		assert.match(leftEdgeHtml, /opacity:1/);
		assert.match(leftEdgeHtml, /opacity:0\.55/);
		assert.match(leftEdgeHtml, /opacity:0\.45/);
		assert.match(leftEdgeHtml, /animate-in fade-in/);
		assert.doesNotMatch(leftEdgeHtml, /animate-fade-in/);
		assert.match(leftEdgeHtml, /\bleft-0\b/);

		const rightEdgeHtml = renderToStaticMarkup(
			createElement(GPATrendChart, { semesters: eightSemesters, defaultActiveIndex: 7 }),
		);
		assert.match(rightEdgeHtml, /Spring 2026/);
		assert.match(rightEdgeHtml, /\bright-0\b/);
	});

	it("removes recharts from dependencies, chart source, and deletes any lazy wrapper", () => {
		const root = process.cwd();
		const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")) as {
			dependencies?: Record<string, string>;
			devDependencies?: Record<string, string>;
		};
		assert.equal(pkg.dependencies?.recharts, undefined);
		assert.equal(pkg.devDependencies?.recharts, undefined);

		const chartSource = fs.readFileSync(
			path.join(root, "components/dashboard/gpa-trend-chart.tsx"),
			"utf8",
		);
		assert.doesNotMatch(chartSource, /from ["']recharts["']/);
		assert.equal(
			fs.existsSync(path.join(root, "components/dashboard/gpa-trend-chart-lazy.tsx")),
			false,
		);
	});
});
