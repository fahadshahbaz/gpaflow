import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GraduationBanner } from "@/components/dashboard/graduation-banner";
import { TopNav } from "@/components/top-nav";
import { resolveUniversitySlug } from "@/lib/grading";
import { getClaims } from "@/lib/supabase/auth";
import { getDashboardStats } from "@/lib/supabase/queries";

async function DashboardGraduationBanner() {
	const claims = await getClaims();
	if (!claims?.sub || !claims.user_metadata?.university) {
		return null;
	}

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

async function DashboardTopNav() {
	const claims = await getClaims();

	if (!claims?.sub) {
		redirect("/login");
	}

	if (!claims.user_metadata?.university) {
		redirect("/onboarding");
	}

	const userName = claims.user_metadata?.name || claims.email?.split("@")[0] || "User";
	return <TopNav userName={userName} userEmail={claims.email} />;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
	return (
		<div className="bg-background text-foreground min-h-screen">
			<Suspense fallback={null}>
				<DashboardGraduationBanner />
			</Suspense>
			<Suspense fallback={<TopNav />}>
				<DashboardTopNav />
			</Suspense>
			<main
				className="flex-1 pt-24"
				style={{ paddingTop: "calc(6rem + var(--banner-offset, 0px))" }}
			>
				{children}
			</main>
		</div>
	);
}
