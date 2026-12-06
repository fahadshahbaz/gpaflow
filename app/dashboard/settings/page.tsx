import { Suspense } from "react";
import { SettingsContent } from "@/components/dashboard/dashboard-sections";
import SettingsLoading from "./loading";

export default function SettingsPage() {
	return (
		<Suspense fallback={<SettingsLoading />}>
			<SettingsContent />
		</Suspense>
	);
}
