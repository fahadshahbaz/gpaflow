import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { getUniversityGradingEngine, resolveUniversitySlug } from "@/lib/grading";
import { getClaims } from "@/lib/supabase/auth";
import { getUserDataCacheTag } from "@/lib/supabase/cache-tags";
import type {
	DashboardStats,
	Semester,
	Subject,
	SubjectInput,
	UniversitySlug,
} from "@/types/grading";

function createCacheSupabaseClient() {
	const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

	if (!url || !serviceKey) {
		throw new Error("Missing Supabase configuration for cached server queries");
	}

	return createSupabaseClient(url, serviceKey, {
		auth: {
			persistSession: false,
			autoRefreshToken: false,
		},
	});
}

async function getUserUniversity(expectedUserId: string): Promise<UniversitySlug> {
	const claims = await getClaims();
	if (!claims?.sub || claims.sub !== expectedUserId) {
		throw new Error("Unauthorized");
	}
	return resolveUniversitySlug(claims.user_metadata?.university);
}

async function getCachedSemesters(userId: string, university: UniversitySlug): Promise<Semester[]> {
	"use cache";
	cacheTag(getUserDataCacheTag(userId));
	cacheLife("hours");

	const supabase = createCacheSupabaseClient();
	const engine = getUniversityGradingEngine(university);

	const { data: semesters, error } = await supabase
		.from("semesters")
		.select(`
			id,
			name,
			semester_number,
			year,
			subjects (
				id,
				name,
				obtained_marks,
				total_marks,
				credit_hours
			)
		`)
		.eq("user_id", userId)
		.order("semester_number", { ascending: true });

	if (error || !semesters) {
		console.error("Error fetching semesters:", error);
		return [];
	}

	type RawSemester = {
		id: string;
		name: string;
		semester_number: number;
		year: number;
		subjects: SubjectInput[] | null;
	};

	return (semesters as RawSemester[]).map((semester): Semester => {
		const rawSubjects = (semester.subjects || []) as SubjectInput[];

		const subjectsWithGrades: Subject[] = rawSubjects.map((subject): Subject => ({
			...subject,
			grade_point: engine.calculateGradePoint(
				subject.obtained_marks,
				subject.credit_hours,
				subject.total_marks,
			),
			letter_grade: String(
				engine.getLetterGrade(subject.obtained_marks, subject.credit_hours, subject.total_marks),
			),
		}));

		const sgpa = engine.calculateSGPA(subjectsWithGrades);
		const totalCreditHours = subjectsWithGrades.reduce((sum, s) => sum + s.credit_hours, 0);

		return {
			id: semester.id,
			name: semester.name,
			semester_number: semester.semester_number,
			year: semester.year,
			sgpa,
			total_credit_hours: totalCreditHours,
			subjects: subjectsWithGrades,
		};
	});
}

async function getCachedDashboardStats(
	userId: string,
	university: UniversitySlug,
	targetGpa: number,
): Promise<DashboardStats> {
	"use cache";
	cacheTag(getUserDataCacheTag(userId));
	cacheLife("hours");

	const semesters = await getCachedSemesters(userId, university);
	const engine = getUniversityGradingEngine(university);

	const cgpa = engine.calculateCGPA(
		semesters.map((s) => ({
			sgpa: s.sgpa,
			totalCreditHours: s.total_credit_hours,
		})),
	);

	const totalCreditHours = semesters.reduce((sum, s) => sum + s.total_credit_hours, 0);

	return {
		cgpa,
		totalCreditHours,
		semesterCount: semesters.length,
		targetGpa,
	};
}

export async function getSemesters(
	userId: string,
	university?: UniversitySlug,
): Promise<Semester[]> {
	const resolvedUniversity = university ?? (await getUserUniversity(userId));
	return getCachedSemesters(userId, resolvedUniversity);
}

export async function getDashboardStats(
	userId: string,
	targetGpa = 3.5,
	university?: UniversitySlug,
): Promise<DashboardStats> {
	const resolvedUniversity = university ?? (await getUserUniversity(userId));
	return getCachedDashboardStats(userId, resolvedUniversity, targetGpa);
}
