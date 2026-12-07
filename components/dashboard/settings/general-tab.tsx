"use client";

import { Check, Loader2 } from "lucide-react";
import { useLayoutEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { type AuthState, updateUserName } from "@/lib/supabase/auth";
import { cn } from "@/lib/utils";
import {
	getClientBannerDismissed,
	setClientBannerDismissed,
	subscribeToBannerPreference,
} from "./shared";

interface GeneralTabProps {
	initialName: string;
	initialEmail: string;
}

export function GeneralTab({ initialName, initialEmail }: GeneralTabProps) {
	const [savedName, setSavedName] = useState(initialName);
	const [nameInput, setNameInput] = useState(initialName);
	const [nameStatus, setNameStatus] = useState<AuthState>({});
	const [isNamePending, startNameTransition] = useTransition();
	const shouldResetNameStatus = useRef(false);

	const bannerDismissed = useSyncExternalStore(
		subscribeToBannerPreference,
		getClientBannerDismissed,
		() => false,
	);

	const isDirty = nameInput.trim() !== savedName.trim();

	function handleNameSubmit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (!isDirty) return;

		setNameStatus({});
		shouldResetNameStatus.current = false;
		const trimmed = nameInput.trim();
		const formData = new FormData();
		formData.set("name", trimmed);

		startNameTransition(async () => {
			const result = await updateUserName({}, formData);
			setNameStatus(result);
			if (result.success) {
				setSavedName(trimmed);
				setNameInput(trimmed);
				shouldResetNameStatus.current = true;
			}
		});
	}

	// Clear stale status message when Cache Components Activity hides this route
	useLayoutEffect(() => {
		return () => {
			if (shouldResetNameStatus.current) {
				shouldResetNameStatus.current = false;
				setNameStatus({});
			}
		};
	}, []);

	return (
		<div>
			<div className="border-b border-slate-200/80 pb-5">
				<h2 className="text-lg font-semibold text-slate-900">General</h2>
				<p className="mt-0.5 text-sm text-slate-500">
					Manage your profile details and dashboard preferences.
				</p>
			</div>

			<form onSubmit={handleNameSubmit}>
				<div className="divide-y divide-slate-200/70">
					{/* Profile Name Row */}
					<div className="flex flex-col gap-4 py-6 sm:flex-row sm:items-start sm:gap-8">
						<div className="sm:w-72 sm:shrink-0">
							<label
								htmlFor="settings-display-name"
								className="block cursor-pointer text-sm font-medium text-slate-800"
							>
								Display name
							</label>
							<p className="mt-1 text-sm text-slate-500">
								Shown in your Overview greeting and navigation menu (2 to 50 characters).
							</p>
						</div>

						<div className="flex-1 sm:max-w-lg">
							<input
								type="text"
								id="settings-display-name"
								name="name"
								value={nameInput}
								onChange={(e) => {
									setNameInput(e.target.value);
									setNameStatus({});
								}}
								placeholder="Enter your display name"
								className="h-10 w-full rounded-[10px] border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
							/>
						</div>
					</div>

					{/* Email Address Row */}
					<div className="flex flex-col gap-4 py-6 sm:flex-row sm:items-start sm:gap-8">
						<div className="sm:w-72 sm:shrink-0">
							<span className="block text-sm font-medium text-slate-800">Email address</span>
							<p className="mt-1 text-sm text-slate-500">
								Locked because your account and semester records are bound to this email.
							</p>
						</div>

						<div className="flex-1 sm:max-w-lg">
							<div className="flex h-10 w-full cursor-not-allowed items-center rounded-[10px] border border-slate-200 bg-slate-100/70 px-3.5 text-sm text-slate-500">
								{initialEmail}
							</div>
						</div>
					</div>

					{/* Graduation Banner Row */}
					<div className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:gap-8">
						<div className="sm:w-72 sm:shrink-0">
							<span className="block text-sm font-medium text-slate-800">Graduation banner</span>
							<p className="mt-1 text-sm text-slate-500">
								Displays on your dashboard once you reach 8 semesters with a 2.00+ CGPA.
							</p>
						</div>

						<div className="flex flex-1 items-center justify-between gap-4 sm:max-w-lg">
							<span className="text-sm text-slate-600">
								{bannerDismissed ? "Hidden in this browser" : "Enabled when eligible"}
							</span>
							<button
								type="button"
								role="switch"
								aria-checked={!bannerDismissed}
								aria-label="Toggle graduation banner visibility"
								onClick={() => setClientBannerDismissed(!bannerDismissed)}
								className={cn(
									"relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:outline-none",
									!bannerDismissed
										? "border-blue-600 bg-blue-600"
										: "border-slate-300 bg-slate-200",
								)}
							>
								<span
									className={cn(
										"inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform duration-200",
										!bannerDismissed ? "translate-x-5" : "translate-x-0",
									)}
								/>
							</button>
						</div>
					</div>
				</div>

				{/* Footer Save Bar */}
				<div className="flex flex-col gap-3 border-t border-slate-200/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
					<div className="min-h-5">
						{nameStatus.error && (
							<p role="alert" className="text-xs font-medium text-rose-600">
								{nameStatus.error}
							</p>
						)}
						{nameStatus.success && (
							<p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600">
								<Check className="h-3.5 w-3.5" />
								{nameStatus.success}
							</p>
						)}
					</div>

					<div className="flex justify-end">
						<Button
							type="submit"
							variant="skeuoPrimary"
							disabled={isNamePending || !isDirty}
							className="h-9 cursor-pointer rounded-[10px] px-4 text-xs font-bold"
						>
							{isNamePending ? (
								<>
									<Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
									Saving...
								</>
							) : (
								"Save changes"
							)}
						</Button>
					</div>
				</div>
			</form>
		</div>
	);
}
