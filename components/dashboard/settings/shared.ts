import type { UniversitySlug } from "@/types/grading";

export type SettingsTabId = "general" | "academic" | "grading";

export interface SettingsFormProps {
	initialName: string;
	initialEmail: string;
	initialUniversity?: UniversitySlug;
	initialTargetGpa?: number;
}

export const BANNER_DISMISSED_KEY = "graduation-banner-dismissed";
export const BANNER_CHANGE_EVENT = "graduation-banner-change";

export function subscribeToBannerPreference(callback: () => void) {
	window.addEventListener("storage", callback);
	window.addEventListener(BANNER_CHANGE_EVENT, callback);
	return () => {
		window.removeEventListener("storage", callback);
		window.removeEventListener(BANNER_CHANGE_EVENT, callback);
	};
}

export function getClientBannerDismissed(): boolean {
	const hasDismissCookie = document.cookie
		.split("; ")
		.some((entry) => entry === `${BANNER_DISMISSED_KEY}=true`);
	return hasDismissCookie || localStorage.getItem(BANNER_DISMISSED_KEY) === "true";
}

export function setClientBannerDismissed(dismissed: boolean) {
	if (dismissed) {
		document.cookie = `${BANNER_DISMISSED_KEY}=true; path=/; max-age=31536000; SameSite=Lax`;
		localStorage.setItem(BANNER_DISMISSED_KEY, "true");
	} else {
		document.cookie = `${BANNER_DISMISSED_KEY}=; path=/; max-age=0; SameSite=Lax`;
		localStorage.removeItem(BANNER_DISMISSED_KEY);
	}
	window.dispatchEvent(new Event(BANNER_CHANGE_EVENT));
}
