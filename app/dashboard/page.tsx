import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ActivityDots } from "@/components/dashboard/activity-dots";
import { GPATrendChart } from "@/components/dashboard/gpa-trend-chart";
import { GradeProgress } from "@/components/dashboard/grade-progress";
import { InsightCard } from "@/components/dashboard/insight-card";
import { StatsCards } from "@/components/dashboard/stats-cards";
import { resolveUniversitySlug } from "@/lib/grading";
import { getClaims } from "@/lib/supabase/auth";
import { getDashboardStats, getSemesters } from "@/lib/supabase/queries";
import DashboardLoading from "./loading";

async function DashboardOverviewContent() {
	const claims = await getClaims();

	if (!claims?.sub) {
		redirect("/login");
	}

	if (!claims.user_metadata?.university) {
		redirect("/onboarding");
	}

	const userTargetGpa =
		typeof claims.user_metadata?.target_gpa === "number" ? claims.user_metadata.target_gpa : 3.5;
	const university = resolveUniversitySlug(claims.user_metadata.university);

	const [stats, semesters] = await Promise.all([
		getDashboardStats(claims.sub, userTargetGpa, university),
		getSemesters(claims.sub, university),
	]);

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

export default function DashboardPage() {
	return (
		<Suspense fallback={<DashboardLoading />}>
			<DashboardOverviewContent />
		</Suspense>
	);
}
