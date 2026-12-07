import { cacheLife, cacheTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ActivityDots } from "@/components/dashboard/activity-dots";
import { GPATrendChart } from "@/components/dashboard/gpa-trend-chart";
import { GradeProgress } from "@/components/dashboard/grade-progress";
import { GraduationBanner } from "@/components/dashboard/graduation-banner";
import { InsightCard } from "@/components/dashboard/insight-card";
import { SemestersWorkspace } from "@/components/dashboard/semesters-workspace";
import { SettingsForm } from "@/components/dashboard/settings-form";
import { StatsCards } from "@/components/dashboard/stats-cards";
import { TopNav } from "@/components/top-nav";
import { resolveUniversitySlug } from "@/lib/grading";
import { getUserDataCacheTag, PRIVATE_DASHBOARD_CACHE_LIFE } from "@/lib/supabase/cache-tags";
import { computeDashboardStats, getDashboardStats, getSemesters } from "@/lib/supabase/queries";
import { getPrivateClaims } from "@/lib/supabase/session";

async function requireOnboardedClaims() {
	const claims = await getPrivateClaims();

	if (!claims?.sub) {
		redirect("/login");
	}

	if (!claims.user_metadata?.university) {
		redirect("/onboarding");
	}

	return claims as typeof claims & {
		sub: string;
		user_metadata: NonNullable<typeof claims.user_metadata>;
	};
}

export async function DashboardGraduationBanner() {
	"use cache: private";
	cacheLife(PRIVATE_DASHBOARD_CACHE_LIFE);

	const cookieStore = await cookies();
	const isDismissed = cookieStore
		.getAll()
		.some((cookie) => cookie.name === "graduation-banner-dismissed" && cookie.value === "true");
	if (isDismissed) {
		return null;
	}

	const claims = await getPrivateClaims();
	if (!claims?.sub || !claims.user_metadata?.university) {
		return null;
	}

	cacheTag(getUserDataCacheTag(claims.sub));

	const userName = claims.user_metadata?.name || claims.email?.split("@")[0] || "User";
	const userTargetGpa =
		typeof claims.user_metadata?.target_gpa === "number" ? claims.user_metadata.target_gpa : 3.5;
	const university = resolveUniversitySlug(claims.user_metadata.university);
	const stats = await getDashboardStats(claims.sub, userTargetGpa, university);

	if (stats.semesterCount < 8 || stats.cgpa < 2.0) {
		return null;
	}

	return <GraduationBanner userName={userName} cgpa={stats.cgpa} />;
}

export async function DashboardTopNav() {
	"use cache: private";
	cacheLife(PRIVATE_DASHBOARD_CACHE_LIFE);

	const claims = await requireOnboardedClaims();
	cacheTag(getUserDataCacheTag(claims.sub));

	const userName = claims.user_metadata?.name || claims.email?.split("@")[0] || "User";
	return <TopNav userName={userName} userEmail={claims.email} />;
}

export async function DashboardOverviewContent() {
	"use cache: private";
	cacheLife(PRIVATE_DASHBOARD_CACHE_LIFE);

	const claims = await requireOnboardedClaims();
	cacheTag(getUserDataCacheTag(claims.sub));

	const userTargetGpa =
		typeof claims.user_metadata?.target_gpa === "number" ? claims.user_metadata.target_gpa : 3.5;
	const university = resolveUniversitySlug(claims.user_metadata.university);

	const semesters = await getSemesters(claims.sub, university);
	const stats = computeDashboardStats(semesters, university, userTargetGpa);

	const userName = claims.user_metadata?.name || claims.email?.split("@")[0] || "User";

	return (
		<div className="mx-auto max-w-400 px-6 py-6">
			{/* Welcome Header */}
			<div className="mb-6">
				<h1 className="text-3xl font-light text-slate-800">
					Welcome back, <span className="font-medium">{userName}</span>
				</h1>
				<p className="mt-1.5 text-slate-500">Here's your academic overview</p>
			</div>

			{/* Stats Grid */}
			<div className="mb-3 grid grid-cols-12 gap-3">
				<StatsCards
					cgpa={stats.cgpa}
					totalCreditHours={stats.totalCreditHours}
					semesterCount={stats.semesterCount}
					targetGpa={stats.targetGpa}
					semesters={semesters}
				/>
			</div>

			{/* GPA Chart + Insights Row */}
			<div className="mb-3 grid grid-cols-12 gap-3">
				<div className="col-span-12 lg:col-span-8">
					<GPATrendChart semesters={semesters} targetGpa={stats.targetGpa} />
				</div>
				<div className="col-span-12 lg:col-span-4">
					<InsightCard semesters={semesters} cgpa={stats.cgpa} />
				</div>
			</div>

			{/* Activity & Grade Distribution Row */}
			<div className="grid grid-cols-12 gap-3">
				<div className="col-span-12 md:col-span-6">
					<ActivityDots semesters={semesters} />
				</div>
				<div className="col-span-12 md:col-span-6">
					<GradeProgress semesters={semesters} />
				</div>
			</div>
		</div>
	);
}

export async function SemestersContent() {
	"use cache: private";
	cacheLife(PRIVATE_DASHBOARD_CACHE_LIFE);

	const claims = await requireOnboardedClaims();
	cacheTag(getUserDataCacheTag(claims.sub));

	const university = resolveUniversitySlug(claims.user_metadata.university);
	const semesters = await getSemesters(claims.sub, university);

	return <SemestersWorkspace semesters={semesters} university={university} />;
}

export async function SettingsContent() {
	"use cache: private";
	cacheLife(PRIVATE_DASHBOARD_CACHE_LIFE);

	const claims = await getPrivateClaims();

	if (!claims?.sub) {
		redirect("/login");
	}

	cacheTag(getUserDataCacheTag(claims.sub));

	const initialName = claims.user_metadata?.name || "";
	const initialEmail = claims.email || "";
	const initialUniversity = resolveUniversitySlug(claims.user_metadata?.university);
	const initialTargetGpa =
		typeof claims.user_metadata?.target_gpa === "number" ? claims.user_metadata.target_gpa : 3.5;

	return (
		<SettingsForm
			initialName={initialName}
			initialEmail={initialEmail}
			initialUniversity={initialUniversity}
			initialTargetGpa={initialTargetGpa}
		/>
	);
}
