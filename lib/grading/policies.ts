import type { UniversitySlug } from "@/types/grading";

export interface GradeRow {
	grade: string;
	marks: string;
	gp: string;
}

export interface UniversityPolicy {
	slug: UniversitySlug;
	name: string;
	shortName: string;
	description: string;
	passMark: string;
	rounding: string;
	calculation: string;
	maxCredits: number;
	usesCustomTotalMarks: boolean;
	totalMarksNote: string;
	gradeTable: GradeRow[];
	isNew?: boolean;
}

export const UNIVERSITY_POLICIES: UniversityPolicy[] = [
	{
		slug: "numl",
		name: "National University of Modern Languages (NUML)",
		shortName: "NUML",
		description: "Uses standard letter grades and a 4.0 GPA scale.",
		passMark: "50%",
		rounding: "Round to nearest whole number",
		calculation: "GPA goes up smoothly inside each grade range",
		maxCredits: 4,
		usesCustomTotalMarks: false,
		totalMarksNote: "Fixed 100 total marks per subject (1 to 4 credit hours).",
		gradeTable: [
			{ grade: "A+", marks: "90% and above", gp: "4.00" },
			{ grade: "A", marks: "80% to 89.99%", gp: "4.00" },
			{ grade: "B+", marks: "75% to 79.99%", gp: "3.50 - 3.99" },
			{ grade: "B", marks: "70% to 74.99%", gp: "3.00 - 3.49" },
			{ grade: "C+", marks: "65% to 69.99%", gp: "2.50 - 2.99" },
			{ grade: "C", marks: "60% to 64.99%", gp: "2.00 - 2.49" },
			{ grade: "D+", marks: "55% to 59.99%", gp: "1.50 - 1.99" },
			{ grade: "D", marks: "50% to 54.99%", gp: "1.00 - 1.49" },
			{ grade: "F", marks: "Below 50%", gp: "0.00" },
		],
	},
	{
		slug: "gcwuf",
		name: "GC University for Women Faisalabad (GCWUF)",
		shortName: "GCWUF",
		description: "Uses special points lookup tables based on credit hours.",
		passMark: "40%",
		rounding: "Round to nearest whole number",
		calculation: "Looks up points from a table based on subject credit hours",
		maxCredits: 5,
		usesCustomTotalMarks: true,
		totalMarksNote:
			"Supports custom total marks per subject; defaults to credit hours x 20 when omitted (1 to 5 credit hours).",
		gradeTable: [
			{
				grade: "A",
				marks: "80% and above",
				gp: "4.00 (varies by credit hours)",
			},
			{
				grade: "B",
				marks: "65% to 79%",
				gp: "3.00 - 3.80 (varies by credit hours)",
			},
			{
				grade: "C",
				marks: "50% to 64%",
				gp: "2.00 - 2.80 (varies by credit hours)",
			},
			{
				grade: "D",
				marks: "40% to 49%",
				gp: "1.00 - 1.90 (varies by credit hours)",
			},
			{ grade: "F", marks: "Below 40%", gp: "0.00" },
		],
	},
	{
		slug: "gcuf_arts",
		name: "GC University Faisalabad (General / Arts)",
		shortName: "GCUF (Arts / General)",
		description: "For bachelor degrees in arts and general science.",
		passMark: "40%",
		rounding: "Ceil Round (decimals always round UP, e.g., 52.1% goes up to 53%)",
		calculation: "Looks up your grade points directly from a table",
		maxCredits: 6,
		usesCustomTotalMarks: true,
		totalMarksNote:
			"Supports custom total marks per subject; defaults to 100 when omitted (1 to 6 credit hours).",
		isNew: true,
		gradeTable: [
			{ grade: "A", marks: "85% and above", gp: "4.00" },
			{ grade: "A-", marks: "80% to 84%", gp: "3.75 - 3.95" },
			{ grade: "B+", marks: "70% to 79%", gp: "3.25 - 3.70" },
			{ grade: "B", marks: "65% to 69%", gp: "3.00 - 3.20" },
			{ grade: "B-", marks: "60% to 64%", gp: "2.70 - 2.94" },
			{ grade: "C+", marks: "55% to 59%", gp: "2.35 - 2.63" },
			{ grade: "C", marks: "50% to 54%", gp: "2.00 - 2.28" },
			{ grade: "C-", marks: "45% to 49%", gp: "1.50 - 1.90" },
			{ grade: "D", marks: "40% to 44%", gp: "1.00 - 1.40" },
			{ grade: "F", marks: "Below 40%", gp: "0.00" },
		],
	},
	{
		slug: "gcuf_eng",
		name: "GC University Faisalabad (Engineering)",
		shortName: "GCUF (Engineering)",
		description: "For bachelor degrees in engineering.",
		passMark: "55%",
		rounding: "Ceil Round (decimals always round UP, e.g., 52.1% goes up to 53%)",
		calculation: "Looks up your grade points from a table. No C-, C, or D grades allowed.",
		maxCredits: 6,
		usesCustomTotalMarks: true,
		totalMarksNote:
			"Supports custom total marks per subject; defaults to 100 when omitted (1 to 6 credit hours).",
		isNew: true,
		gradeTable: [
			{ grade: "A", marks: "85% and above", gp: "4.00" },
			{ grade: "A-", marks: "80% to 84%", gp: "3.75 - 3.95" },
			{ grade: "B+", marks: "70% to 79%", gp: "3.25 - 3.70" },
			{ grade: "B", marks: "65% to 69%", gp: "3.00 - 3.20" },
			{ grade: "B-", marks: "60% to 64%", gp: "2.70 - 2.94" },
			{ grade: "C+", marks: "55% to 59%", gp: "2.35 - 2.63" },
			{ grade: "F", marks: "Below 55%", gp: "0.00" },
		],
	},
];

export const UNIVERSITY_POLICY_MAP: Record<UniversitySlug, UniversityPolicy> = Object.fromEntries(
	UNIVERSITY_POLICIES.map((policy) => [policy.slug, policy]),
) as Record<UniversitySlug, UniversityPolicy>;
