export function getUserDataCacheTag(userId: string): string {
	return `user-data:${userId}`;
}
