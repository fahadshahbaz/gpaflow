import { getCurrentYear } from "@/lib/date";
import { SupportedUniversitiesClient } from "./universities-client";

export default async function SupportedUniversitiesPage() {
	const year = await getCurrentYear();
	return <SupportedUniversitiesClient year={year} />;
}
