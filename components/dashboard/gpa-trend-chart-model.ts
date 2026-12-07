import type { Semester } from "@/types/grading";

export const GPA_CHART_MAX_Y = 4.1;
const CONNECTOR_VIEWBOX_WIDTH = 1000;
const CONNECTOR_VIEWBOX_HEIGHT = 120;
const MAX_TOOLTIP_BOTTOM_PCT = 62;
const EDGE_ALIGN_THRESHOLD_PCT = 26;

export interface ChartDataPoint {
	name: string;
	semester: string;
	sgpa: number;
	cgpa: number;
	credits: number;
	heightPct: number;
	centerPct: number;
}

export interface BarPresentation {
	isActive: boolean;
	isDimmed: boolean;
	isLatest: boolean;
	opacity: number;
	labelOpacity: number;
	useFadedGradient: boolean;
}

export type TooltipHorizontalAlign = "left" | "center" | "right";

export interface TooltipPlacement {
	align: TooltipHorizontalAlign;
	pointerLeftPct: number;
	bottomPct: number;
}

export type ChartInteractionAction =
	| { type: "pointerEnter"; index: number; pointerType: string }
	| { type: "pointerLeave"; pointerType: string }
	| { type: "click"; index: number; isTouchTap: boolean }
	| { type: "focus"; index: number; isTouch: boolean }
	| { type: "blur" }
	| { type: "escape" };

/** Builds normalized GPA series points with cumulative weighted CGPA and layout percentages. */
export function buildGpaTrendPoints(semesters: Semester[]): ChartDataPoint[] {
	if (semesters.length === 0) return [];

	const total = semesters.length;

	return semesters.reduce<{
		points: ChartDataPoint[];
		cumulativePoints: number;
		cumulativeCredits: number;
	}>(
		(acc, semester, index) => {
			const cumulativePoints = acc.cumulativePoints + semester.sgpa * semester.total_credit_hours;
			const cumulativeCredits = acc.cumulativeCredits + semester.total_credit_hours;
			const cgpa = cumulativeCredits > 0 ? cumulativePoints / cumulativeCredits : 0;
			const clampedSgpa = Math.min(Math.max(semester.sgpa, 0), GPA_CHART_MAX_Y);

			acc.points.push({
				name: `S${index + 1}`,
				semester: semester.name,
				sgpa: Number(semester.sgpa.toFixed(2)),
				cgpa: Number(cgpa.toFixed(2)),
				credits: semester.total_credit_hours,
				heightPct: Number(((clampedSgpa / GPA_CHART_MAX_Y) * 100).toFixed(2)),
				centerPct: Number((((index + 0.5) / total) * 100).toFixed(4)),
			});

			return {
				points: acc.points,
				cumulativePoints,
				cumulativeCredits,
			};
		},
		{ points: [], cumulativePoints: 0, cumulativeCredits: 0 },
	).points;
}

/** Builds a closed SVG area path beneath semester tops when at least two points exist. */
export function buildConnectorAreaPath(
	points: readonly ChartDataPoint[],
	width = CONNECTOR_VIEWBOX_WIDTH,
	height = CONNECTOR_VIEWBOX_HEIGHT,
): string {
	if (points.length < 2) return "";

	const coords = points.map((point) => ({
		x: Number(((point.centerPct / 100) * width).toFixed(2)),
		y: Number((height - (point.heightPct / 100) * height).toFixed(2)),
	}));

	const first = coords[0];
	const last = coords[coords.length - 1];
	const segments = coords.map((pt) => `L ${pt.x},${pt.y}`).join(" ");

	return `M ${first.x},${height} ${segments} L ${last.x},${height} Z`;
}

/** Computes visual emphasis and dimming state for a semester bar and its bottom label. */
export function getBarPresentation(
	index: number,
	totalCount: number,
	activeIndex: number | null,
): BarPresentation {
	const isLatest = index === totalCount - 1;

	if (activeIndex !== null) {
		if (activeIndex === index) {
			return {
				isActive: true,
				isDimmed: false,
				isLatest,
				opacity: 1,
				labelOpacity: 1,
				useFadedGradient: false,
			};
		}

		return {
			isActive: false,
			isDimmed: true,
			isLatest,
			opacity: 0.55,
			labelOpacity: 0.45,
			useFadedGradient: true,
		};
	}

	return {
		isActive: false,
		isDimmed: false,
		isLatest,
		opacity: isLatest ? 1 : 0.45,
		labelOpacity: 1,
		useFadedGradient: false,
	};
}

/** Computes edge-safe horizontal alignment and header-safe vertical placement for the tooltip. */
export function getTooltipPlacement(point: ChartDataPoint): TooltipPlacement {
	const align: TooltipHorizontalAlign =
		point.centerPct <= EDGE_ALIGN_THRESHOLD_PCT
			? "left"
			: point.centerPct >= 100 - EDGE_ALIGN_THRESHOLD_PCT
				? "right"
				: "center";

	return {
		align,
		pointerLeftPct: point.centerPct,
		bottomPct: Math.min(point.heightPct, MAX_TOOLTIP_BOTTOM_PCT),
	};
}

/** Updates active semester index across desktop hover, touch tap, keyboard focus, and dismissal. */
export function reduceChartActiveIndex(
	current: number | null,
	action: ChartInteractionAction,
): number | null {
	switch (action.type) {
		case "pointerEnter":
			return action.pointerType === "touch" ? current : action.index;
		case "pointerLeave":
			return action.pointerType === "touch" ? current : null;
		case "click":
			if (action.isTouchTap) {
				return current === action.index ? null : action.index;
			}
			return action.index;
		case "focus":
			return action.isTouch ? current : action.index;
		case "blur":
		case "escape":
			return null;
	}
}
