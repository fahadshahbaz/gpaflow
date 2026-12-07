import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { getUniversityGradingEngine, resolveUniversitySlug } from "@/lib/grading";
import { normalizeAndGradeSemesters, type RawSemesterRow } from "@/lib/grading/semesters";
import { getUserDataCacheTag } from "@/lib/supabase/cache-tags";
import { getPrivateClaims } from "@/lib/supabase/session";
import type { DashboardStats, Semester, UniversitySlug } from "@/types/grading";

let cachedServiceClient: ReturnType<typeof createSupabaseClient> | null = null;

function createCacheSupabaseClient() {
	if (cachedServiceClient) {
		return cachedServiceClient;
	}

	const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

	if (!url || !serviceKey) {
		throw new Error("Missing Supabase configuration for cached server queries");
	}

	cachedServiceClient = createSupabaseClient(url, serviceKey, {
		auth: {
			persistSession: false,
			autoRefreshToken: false,
		},
	});

	return cachedServiceClient;
}

async function authorizeAndResolveUniversity(
	expectedUserId: string,
	university?: UniversitySlug,
): Promise<UniversitySlug> {
	const claims = await getPrivateClaims();
	if (!claims?.sub || claims.sub !== expectedUserId) {
		throw new Error("Unauthorized");
	}
	return university ?? resolveUniversitySlug(claims.user_metadata?.university);
}

async function getCachedSemesters(userId: string, university: UniversitySlug): Promise<Semester[]> {
	"use cache";
	cacheTag(getUserDataCacheTag(userId));
	cacheLife("hours");

	const supabase = createCacheSupabaseClient();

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
		throw new Error(error?.message || "Failed to fetch semesters");
	}

	return normalizeAndGradeSemesters(semesters as RawSemesterRow[], university);
}

export function computeDashboardStats(
	semesters: Semester[],
	university: UniversitySlug,
	targetGpa: number,
): DashboardStats {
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

async function getCachedDashboardStats(
	userId: string,
	university: UniversitySlug,
	targetGpa: number,
): Promise<DashboardStats> {
	"use cache";
	cacheTag(getUserDataCacheTag(userId));
	cacheLife("hours");

	const semesters = await getCachedSemesters(userId, university);
	return computeDashboardStats(semesters, university, targetGpa);
}

export async function getSemesters(
	userId: string,
	university?: UniversitySlug,
): Promise<Semester[]> {
	const resolvedUniversity = await authorizeAndResolveUniversity(userId, university);
	return getCachedSemesters(userId, resolvedUniversity);
}

export async function getDashboardStats(
	userId: string,
	targetGpa = 3.5,
	university?: UniversitySlug,
): Promise<DashboardStats> {
	const resolvedUniversity = await authorizeAndResolveUniversity(userId, university);
	return getCachedDashboardStats(userId, resolvedUniversity, targetGpa);
}
