import { Suspense } from "react";
import { SemestersContent } from "@/components/dashboard/dashboard-sections";
import SemestersLoading from "./loading";

export default function SemestersPage() {
	return (
		<Suspense fallback={<SemestersLoading />}>
			<SemestersContent />
		</Suspense>
	);
}
