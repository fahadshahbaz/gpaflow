import { Suspense } from "react";
import {
	DashboardGraduationBanner,
	DashboardTopNav,
} from "@/components/dashboard/dashboard-sections";
import { TopNav } from "@/components/top-nav";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
	return (
		<div className="dashboard-shell bg-background text-foreground min-h-screen overflow-x-clip">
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
