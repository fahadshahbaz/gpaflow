"use client";

import { X } from "lucide-react";
import { useSyncExternalStore } from "react";

const BANNER_DISMISSED_KEY = "graduation-banner-dismissed";
const BANNER_CHANGE_EVENT = "graduation-banner-change";

interface GraduationBannerProps {
	userName: string;
	cgpa: number;
	initialDismissed?: boolean;
}

function subscribeToBannerDismissal(callback: () => void) {
	window.addEventListener("storage", callback);
	window.addEventListener(BANNER_CHANGE_EVENT, callback);
	return () => {
		window.removeEventListener("storage", callback);
		window.removeEventListener(BANNER_CHANGE_EVENT, callback);
	};
}

function getClientBannerDismissed() {
	const hasDismissCookie = document.cookie
		.split("; ")
		.some((entry) => entry === `${BANNER_DISMISSED_KEY}=true`);
	return hasDismissCookie || localStorage.getItem(BANNER_DISMISSED_KEY) === "true";
}

export function GraduationBanner({
	userName,
	cgpa,
	initialDismissed = false,
}: GraduationBannerProps) {
	const dismissed = useSyncExternalStore(
		subscribeToBannerDismissal,
		getClientBannerDismissed,
		() => initialDismissed,
	);

	const handleDismiss = () => {
		document.cookie = `${BANNER_DISMISSED_KEY}=true; path=/; max-age=31536000; SameSite=Lax`;
		localStorage.setItem(BANNER_DISMISSED_KEY, "true");
		window.dispatchEvent(new Event(BANNER_CHANGE_EVENT));
	};

	if (dismissed) return null;

	const message = `🎓 Congratulations ${userName}! You've completed all 8 semesters with a CGPA of ${cgpa.toFixed(2)} — Well done! 🎉`;

	return (
		<div
			data-graduation-banner="visible"
			className="fixed top-0 right-0 left-0 z-[60] overflow-hidden border-b border-slate-200 bg-slate-100 text-slate-600"
		>
			<div className="relative flex h-8 items-center">
				{/* Marquee track */}
				<div className="flex-1 overflow-hidden">
					<div className="marquee-track flex whitespace-nowrap">
						{Array.from({ length: 4 }, (_, i) => (
							<span key={i} className="inline-block px-12 text-xs font-normal tracking-wide">
								{message}
							</span>
						))}
					</div>
				</div>

				{/* Close button */}
				<button
					type="button"
					onClick={handleDismiss}
					className="absolute top-1/2 right-2 flex h-5 w-5 flex-shrink-0 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-slate-200 text-slate-500 transition-colors hover:bg-slate-300"
					aria-label="Dismiss banner"
				>
					<X className="h-3 w-3" />
				</button>
			</div>
		</div>
	);
}
