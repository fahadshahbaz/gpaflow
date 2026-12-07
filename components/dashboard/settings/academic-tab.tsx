"use client";

import { Check, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { UNIVERSITY_POLICIES, UNIVERSITY_POLICY_MAP } from "@/lib/grading/policies";
import { parseTargetGpaInput } from "@/lib/optimistic/dashboard";
import { type AuthState, updateTargetGpa, updateUniversity } from "@/lib/supabase/auth";
import { cn } from "@/lib/utils";
import type { UniversitySlug } from "@/types/grading";

interface AcademicTabProps {
	initialUniversity: UniversitySlug;
	initialTargetGpa: number;
	onAcademicUpdated?: (next: { university?: UniversitySlug; targetGpa?: number }) => void;
}

const TARGET_PRESETS = [3.0, 3.5, 3.75, 4.0];

export function AcademicTab({
	initialUniversity,
	initialTargetGpa,
	onAcademicUpdated,
}: AcademicTabProps) {
	const [savedUniversity, setSavedUniversity] = useState<UniversitySlug>(initialUniversity);
	const [selectedUniversity, setSelectedUniversity] = useState<UniversitySlug>(initialUniversity);

	const [savedTargetGpa, setSavedTargetGpa] = useState<number>(initialTargetGpa);
	const [targetInput, setTargetInput] = useState<string>(initialTargetGpa.toFixed(2));

	const [status, setStatus] = useState<AuthState>({});
	const [isPending, startTransition] = useTransition();

	const isUniversityDirty = selectedUniversity !== savedUniversity;
	const parsedCurrentTarget = parseTargetGpaInput(targetInput);
	const isTargetDirty =
		parsedCurrentTarget === null
			? targetInput.trim() !== savedTargetGpa.toFixed(2)
			: Math.abs(parsedCurrentTarget - savedTargetGpa) > 0.0001;
	const isDirty = isUniversityDirty || isTargetDirty;

	const selectedPolicy = UNIVERSITY_POLICY_MAP[selectedUniversity];

	function handleSaveAll(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (!isDirty) return;

		if (isTargetDirty && parsedCurrentTarget === null) {
			setStatus({ error: "Enter a valid Target GPA between 0.00 and 4.00" });
			return;
		}

		setStatus({});
		startTransition(async () => {
			let nextUniversity = savedUniversity;
			let nextTarget = savedTargetGpa;

			if (isUniversityDirty) {
				const uniResult = await updateUniversity(selectedUniversity);
				if (uniResult.error) {
					setStatus({ error: uniResult.error });
					return;
				}
				nextUniversity = selectedUniversity;
				setSavedUniversity(selectedUniversity);
			}

			if (isTargetDirty && parsedCurrentTarget !== null) {
				const gpaResult = await updateTargetGpa(parsedCurrentTarget);
				if (gpaResult.error) {
					setStatus({ error: gpaResult.error });
					return;
				}
				nextTarget = parsedCurrentTarget;
				setSavedTargetGpa(parsedCurrentTarget);
				setTargetInput(parsedCurrentTarget.toFixed(2));
			}

			onAcademicUpdated?.({
				university: nextUniversity,
				targetGpa: nextTarget,
			});
			setStatus({ success: "Academic settings updated" });
		});
	}

	return (
		<div>
			<div className="border-b border-slate-200/80 pb-5">
				<h2 className="text-lg font-semibold text-slate-900">Academic</h2>
				<p className="mt-0.5 text-sm text-slate-500">
					Choose your university grading system and set your target GPA goal.
				</p>
			</div>

			<form onSubmit={handleSaveAll}>
				<div className="divide-y divide-slate-200/70">
					{/* University Dropdown Row */}
					<div className="flex flex-col gap-4 py-6 sm:flex-row sm:items-start sm:gap-8">
						<div className="sm:w-72 sm:shrink-0">
							<label
								htmlFor="settings-university"
								className="block cursor-pointer text-sm font-medium text-slate-800"
							>
								University
							</label>
							<p className="mt-1 text-sm text-slate-500">
								Your existing marks recalculate automatically if you switch universities.
							</p>
						</div>

						<div className="flex-1 space-y-2 sm:max-w-lg">
							<Select
								value={selectedUniversity}
								onValueChange={(value) => {
									setSelectedUniversity(value as UniversitySlug);
									setStatus({});
								}}
								disabled={isPending}
							>
								<SelectTrigger id="settings-university" aria-label="Select university">
									<SelectValue placeholder="Choose university" />
								</SelectTrigger>
								<SelectContent>
									{UNIVERSITY_POLICIES.map((uni) => (
										<SelectItem key={uni.slug} value={uni.slug}>
											{uni.name}
										</SelectItem>
									))}
								</SelectContent>
							</Select>

							<p className="text-xs text-slate-500">
								Pass mark {selectedPolicy.passMark}. {selectedPolicy.totalMarksNote}
							</p>
						</div>
					</div>

					{/* Target GPA Row */}
					<div className="flex flex-col gap-4 py-6 sm:flex-row sm:items-start sm:gap-8">
						<div className="sm:w-72 sm:shrink-0">
							<label
								htmlFor="settings-target-gpa"
								className="block cursor-pointer text-sm font-medium text-slate-800"
							>
								Target GPA
							</label>
							<p className="mt-1 text-sm text-slate-500">
								Used on your Overview page to show progress toward your goal (0.00 to 4.00).
							</p>
						</div>

						<div className="flex-1 space-y-2.5 sm:max-w-lg">
							<div className="flex flex-wrap items-center gap-2.5">
								<input
									id="settings-target-gpa"
									type="number"
									step="0.01"
									min="0"
									max="4"
									value={targetInput}
									onChange={(e) => {
										setTargetInput(e.target.value);
										setStatus({});
									}}
									disabled={isPending}
									className="h-10 w-28 rounded-[10px] border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-900 tabular-nums shadow-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
								/>

								<div className="flex flex-wrap gap-1.5">
									{TARGET_PRESETS.map((preset) => (
										<button
											key={preset}
											type="button"
											onClick={() => {
												setTargetInput(preset.toFixed(2));
												setStatus({});
											}}
											className={cn(
												"cursor-pointer rounded-[8px] border px-2.5 py-1.5 text-xs font-medium tabular-nums transition-colors",
												Number(targetInput) === preset
													? "border-blue-500 bg-blue-50 text-blue-700"
													: "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
											)}
										>
											{preset.toFixed(2)}
										</button>
									))}
								</div>
							</div>

							<p className="text-xs text-slate-400">
								Current saved goal:{" "}
								<span className="font-medium text-slate-600 tabular-nums">
									{savedTargetGpa.toFixed(2)}
								</span>
							</p>
						</div>
					</div>

					{/* Simplified Tracking Overview Row */}
					<div className="flex flex-col gap-4 py-6 sm:flex-row sm:items-start sm:gap-8">
						<div className="sm:w-72 sm:shrink-0">
							<span className="block text-sm font-medium text-slate-800">How tracking works</span>
							<p className="mt-1 text-sm text-slate-500">
								A quick guide to what you see on your dashboard.
							</p>
						</div>

						<ul className="flex-1 space-y-2.5 text-sm text-slate-600 sm:max-w-lg">
							<li>
								<strong className="font-medium text-slate-800">Full degree view:</strong> Track up
								to 8 semesters, with one progress segment per semester on Overview.
							</li>
							<li>
								<strong className="font-medium text-slate-800">Subject limits:</strong> Allowed
								credit hours match your university (1 to 4 for NUML, 1 to 5 for GCWUF, 1 to 6 for
								GCUF).
							</li>
							<li>
								<strong className="font-medium text-slate-800">Semester insights:</strong> Your
								Overview compares your latest two semesters to highlight if your GPA improved or
								dropped.
							</li>
						</ul>
					</div>
				</div>

				{/* Single Footer Save Bar */}
				<div className="flex flex-col gap-3 border-t border-slate-200/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
					<div className="min-h-5">
						{status.error && (
							<p role="alert" className="text-xs font-medium text-rose-600">
								{status.error}
							</p>
						)}
						{status.success && (
							<p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600">
								<Check className="h-3.5 w-3.5" />
								{status.success}
							</p>
						)}
					</div>

					<div className="flex justify-end">
						<Button
							type="submit"
							variant="skeuoPrimary"
							disabled={isPending || !isDirty}
							className="h-9 cursor-pointer rounded-[10px] px-4 text-xs font-bold"
						>
							{isPending ? (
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
