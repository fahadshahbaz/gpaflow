import { Suspense } from "react";
import { DashboardOverviewContent } from "@/components/dashboard/dashboard-sections";
import DashboardLoading from "./loading";

export default function DashboardPage() {
	return (
		<Suspense fallback={<DashboardLoading />}>
			<DashboardOverviewContent />
		</Suspense>
	);
}
