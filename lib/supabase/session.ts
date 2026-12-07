import { cacheLife, cacheTag } from "next/cache";
import { getClaims } from "@/lib/supabase/auth";
import { getUserDataCacheTag, PRIVATE_DASHBOARD_CACHE_LIFE } from "@/lib/supabase/cache-tags";

/**
 * Resolves verified JWT claims inside a `"use cache: private"` scope so Next.js
 * can include session-authenticated UI in per-session App Shells and
 * deduplicate claims verification across sibling Suspense boundaries.
 */
export async function getPrivateClaims() {
	"use cache: private";
	cacheLife(PRIVATE_DASHBOARD_CACHE_LIFE);

	const claims = await getClaims();
	if (claims?.sub) {
		cacheTag(getUserDataCacheTag(claims.sub));
	}
	return claims;
}
