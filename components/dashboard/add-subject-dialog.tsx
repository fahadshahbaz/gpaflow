"use client";

import { Plus } from "lucide-react";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getUniversityGradingEngine } from "@/lib/grading";
import { createSubject, type SubjectInput } from "@/lib/supabase/mutations";
import type { UniversitySlug } from "@/types/grading";

interface AddSubjectDialogProps {
	semesterId: string;
	semesterName: string;
	university: UniversitySlug;
	trigger?: React.ReactNode;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	onCreateSubject?: (semesterId: string, data: SubjectInput) => void;
}

export function AddSubjectDialog({
	semesterId,
	semesterName,
	university,
	trigger,
	open: controlledOpen,
	onOpenChange,
	onCreateSubject,
}: AddSubjectDialogProps) {
	const isControlled = controlledOpen !== undefined;
	const [internalOpen, setInternalOpen] = useState(false);
	const open = isControlled ? controlledOpen : internalOpen;
	const [name, setName] = useState("");
	const [marks, setMarks] = useState("");
	const [totalMarks, setTotalMarks] = useState("100");
	const [creditHours, setCreditHours] = useState("");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function handleOpenChange(isOpen: boolean) {
		if (!isControlled) {
			setInternalOpen(isOpen);
		}
		if (!isOpen) resetForm();
		onOpenChange?.(isOpen);
	}

	const engine = getUniversityGradingEngine(university);
	const showTotalMarks = ["gcwuf", "gcuf_arts", "gcuf_eng"].includes(university);
	const maxCredits = university === "numl" ? 4 : university === "gcwuf" ? 5 : 6;

	const gradePreview = useMemo(() => {
		const marksNum = Number.parseFloat(marks);
		const totalMarksNum = Number.parseFloat(totalMarks);
		const creditHoursNum = Number.parseInt(creditHours, 10) || 3;

		if (Number.isNaN(marksNum) || marksNum < 0) return null;
		if (showTotalMarks && (Number.isNaN(totalMarksNum) || totalMarksNum <= 0)) return null;
		if (marksNum > (showTotalMarks ? totalMarksNum : 100)) return null;

		const maxMarks = showTotalMarks ? totalMarksNum : 100;
		const percentage = (marksNum / maxMarks) * 100;

		return {
			letterGrade: engine.getLetterGrade(
				marksNum,
				creditHoursNum,
				showTotalMarks ? totalMarksNum : undefined,
			),
			gradePoint: engine.calculateGradePoint(
				marksNum,
				creditHoursNum,
				showTotalMarks ? totalMarksNum : undefined,
			),
			percentage: percentage.toFixed(1),
		};
	}, [marks, totalMarks, creditHours, engine, showTotalMarks]);

	function resetForm() {
		setName("");
		setMarks("");
		setTotalMarks("100");
		setCreditHours("");
		setError(null);
	}

	function handleNumericChange(value: string, setter: (val: string) => void, allowDecimal = true) {
		const filtered = allowDecimal
			? value.replace(/[^0-9.]/g, "").replace(/(\.)(?=.*\.)/g, "")
			: value.replace(/[^0-9]/g, "");
		setter(filtered);
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();

		const trimmedName = name.trim();
		const marksNum = Number.parseFloat(marks);
		const totalMarksNum = Number.parseFloat(totalMarks);
		const creditHoursNum = Number.parseInt(creditHours, 10);

		if (!trimmedName) {
			setError("Subject name is required");
			return;
		}

		const maxMarks = showTotalMarks ? totalMarksNum : 100;
		if (Number.isNaN(marksNum) || marksNum < 0 || marksNum > maxMarks) {
			setError(`Marks must be between 0 and ${maxMarks}`);
			return;
		}

		if (showTotalMarks && (Number.isNaN(totalMarksNum) || totalMarksNum <= 0)) {
			setError("Total marks must be greater than 0");
			return;
		}

		if (Number.isNaN(creditHoursNum) || creditHoursNum < 1 || creditHoursNum > maxCredits) {
			setError(`Credit hours must be between 1 and ${maxCredits}`);
			return;
		}

		if (onCreateSubject) {
			const payload: SubjectInput = {
				name: trimmedName,
				obtained_marks: marksNum,
				total_marks: showTotalMarks ? totalMarksNum : undefined,
				credit_hours: creditHoursNum,
			};
			handleOpenChange(false);
			onCreateSubject(semesterId, payload);
			return;
		}

		setLoading(true);
		setError(null);

		try {
			const result = await createSubject(semesterId, {
				name: trimmedName,
				obtained_marks: marksNum,
				total_marks: showTotalMarks ? totalMarksNum : undefined,
				credit_hours: creditHoursNum,
			});
			if (result?.error) {
				setError(result.error);
				return;
			}
			handleOpenChange(false);
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : "Failed to add subject");
		} finally {
			setLoading(false);
		}
	}

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			{!isControlled && (
				<DialogTrigger asChild>
					{trigger || (
						<Button
							variant="ghost"
							size="sm"
							className="text-primary hover:text-primary-700 hover:bg-primary-50 h-8"
						>
							<Plus className="mr-1 h-4 w-4" />
							Add subject
						</Button>
					)}
				</DialogTrigger>
			)}
			<DialogContent className="sm:max-w-[460px]">
				<DialogHeader className="space-y-1">
					<DialogTitle className="text-base font-semibold text-slate-900">Add Subject</DialogTitle>
					<DialogDescription className="text-sm text-slate-500">
						Add a subject to {semesterName}
					</DialogDescription>
				</DialogHeader>

				<form onSubmit={handleSubmit} className="space-y-4">
					<Field>
						<FieldLabel className="mb-1.5 block text-sm font-medium text-slate-700">
							Subject Name
						</FieldLabel>
						<Input
							placeholder="e.g. Calculus, Programming Fundamentals"
							value={name}
							onChange={(e) => setName(e.target.value)}
							className="h-10 rounded-[10px] border border-slate-200/90 bg-white px-3 text-sm text-slate-800 shadow-none transition-colors placeholder:text-slate-400 focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/20"
							disabled={loading}
						/>
					</Field>

					<div className={`grid items-end gap-3 ${showTotalMarks ? "grid-cols-3" : "grid-cols-2"}`}>
						<Field>
							<FieldLabel className="mb-1.5 block text-sm font-medium text-slate-700">
								Obtained Marks
							</FieldLabel>
							<Input
								type="text"
								inputMode="decimal"
								placeholder={showTotalMarks ? "0" : "0 - 100"}
								value={marks}
								onChange={(e) => handleNumericChange(e.target.value, setMarks)}
								className="h-10 rounded-[10px] border border-slate-200/90 bg-white px-3 text-sm text-slate-800 tabular-nums shadow-none transition-colors placeholder:text-slate-400 focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/20"
								disabled={loading}
							/>
						</Field>

						{showTotalMarks && (
							<Field>
								<FieldLabel className="mb-1.5 block text-sm font-medium text-slate-700">
									Total Marks
								</FieldLabel>
								<Input
									type="text"
									inputMode="numeric"
									placeholder="100"
									value={totalMarks}
									onChange={(e) => handleNumericChange(e.target.value, setTotalMarks, false)}
									className="h-10 rounded-[10px] border border-slate-200/90 bg-white px-3 text-sm text-slate-800 tabular-nums shadow-none transition-colors placeholder:text-slate-400 focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/20"
									disabled={loading}
								/>
							</Field>
						)}

						<Field>
							<FieldLabel className="mb-1.5 block text-sm font-medium text-slate-700">
								Credit Hours
							</FieldLabel>
							<Input
								type="text"
								inputMode="numeric"
								placeholder={`1 - ${maxCredits}`}
								value={creditHours}
								onChange={(e) => handleNumericChange(e.target.value, setCreditHours, false)}
								className="h-10 rounded-[10px] border border-slate-200/90 bg-white px-3 text-sm text-slate-800 tabular-nums shadow-none transition-colors placeholder:text-slate-400 focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/20"
								disabled={loading}
							/>
						</Field>
					</div>

					{gradePreview && (
						<div className="animate-in fade-in slide-in-from-top-2 rounded-[12px] border border-blue-200/80 bg-blue-50/50 p-3.5 duration-200">
							<p className="mb-2 text-[11px] font-semibold tracking-wider text-blue-700 uppercase">
								Grade Preview
							</p>
							<div className="flex items-center justify-between">
								<div className="flex items-center gap-3">
									<span className="inline-flex min-w-9 items-center justify-center rounded-[8px] border border-blue-200 bg-white px-2.5 py-1 text-sm font-semibold text-blue-700">
										{gradePreview.letterGrade}
									</span>
									<div>
										<p className="text-xl font-semibold text-slate-900 tabular-nums">
											{gradePreview.gradePoint.toFixed(2)}
										</p>
										<p className="text-xs text-slate-500">Grade Points</p>
									</div>
								</div>
								<div className="text-right">
									<p className="text-base font-medium text-slate-700 tabular-nums">
										{gradePreview.percentage}%
									</p>
									<p className="text-xs text-slate-500">Percentage</p>
								</div>
							</div>
						</div>
					)}

					{error && (
						<div className="animate-in fade-in slide-in-from-top-1 duration-150">
							<FieldError className="text-destructive text-sm">{error}</FieldError>
						</div>
					)}

					<DialogFooter className="gap-2 pt-1">
						<Button
							type="button"
							variant="outline"
							onClick={() => handleOpenChange(false)}
							disabled={loading}
							className="h-9 cursor-pointer rounded-[10px] border-slate-200/90 bg-white px-4 text-xs font-semibold text-slate-700 shadow-none hover:bg-slate-50 hover:text-slate-900"
						>
							Cancel
						</Button>
						<Button
							type="submit"
							variant="skeuoPrimary"
							disabled={loading || !name.trim() || !marks || !creditHours}
							className="h-9 cursor-pointer rounded-[10px] px-4 text-xs font-bold disabled:opacity-50"
						>
							{loading ? (
								<span className="flex items-center gap-2">
									<span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
									Adding...
								</span>
							) : (
								"Add Subject"
							)}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
