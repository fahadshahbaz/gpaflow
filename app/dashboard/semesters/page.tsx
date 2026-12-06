import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SemestersWorkspace } from "@/components/dashboard/semesters-workspace";
import { resolveUniversitySlug } from "@/lib/grading";
import { getClaims } from "@/lib/supabase/auth";
import { getSemesters } from "@/lib/supabase/queries";
import SemestersLoading from "./loading";

async function SemestersContent() {
	const claims = await getClaims();

	if (!claims?.sub) {
		redirect("/login");
	}

	if (!claims.user_metadata?.university) {
		redirect("/onboarding");
	}

	const university = resolveUniversitySlug(claims.user_metadata.university);
	const semesters = await getSemesters(claims.sub, university);

	return <SemestersWorkspace semesters={semesters} university={university} />;
}

export default function SemestersPage() {
	return (
		<Suspense fallback={<SemestersLoading />}>
			<SemestersContent />
		</Suspense>
	);
}
