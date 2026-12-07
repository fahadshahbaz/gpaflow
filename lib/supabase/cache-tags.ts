export const PRIVATE_DASHBOARD_CACHE_LIFE = {
	stale: 1800,
	revalidate: 3600,
	expire: 86400,
} as const;

export function getUserDataCacheTag(userId: string): string {
	return `user-data:${userId}`;
}
