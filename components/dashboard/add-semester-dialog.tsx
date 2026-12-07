"use client";

import { Plus } from "lucide-react";

import { useState } from "react";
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
import { createSemester } from "@/lib/supabase/mutations";

const MAX_SEMESTERS = 8;

export function AddSemesterDialog({
	semesterCount = 0,
	open: controlledOpen,
	onOpenChange,
	onCreateSemester,
}: {
	semesterCount?: number;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	onCreateSemester?: (name: string) => void;
}) {
	const isMaxReached = semesterCount >= MAX_SEMESTERS;
	const isControlled = controlledOpen !== undefined;
	const [internalOpen, setInternalOpen] = useState(false);
	const open = isControlled ? controlledOpen : internalOpen;
	const [name, setName] = useState("");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function handleOpenChange(nextOpen: boolean) {
		if (!isControlled) {
			setInternalOpen(nextOpen);
		}
		if (!nextOpen) {
			setName("");
			setError(null);
		}
		onOpenChange?.(nextOpen);
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!name.trim()) return;

		if (onCreateSemester) {
			const trimmedName = name.trim();
			handleOpenChange(false);
			onCreateSemester(trimmedName);
			return;
		}

		setLoading(true);
		setError(null);

		try {
			const result = await createSemester(name);
			if (result?.error) {
				setError(result.error);
				return;
			}
			handleOpenChange(false);
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : "Failed to create semester");
		} finally {
			setLoading(false);
		}
	}

	if (isMaxReached && !isControlled) {
		return (
			<Button
				disabled
				className="flex h-9 items-center justify-center rounded-[10px] border border-slate-200 bg-slate-100 px-4 text-xs font-bold text-slate-400 opacity-60"
				title="Maximum of 8 semesters reached"
			>
				<Plus className="mr-1.5 h-3.5 w-3.5" />
				New Semester
			</Button>
		);
	}

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			{!isControlled && (
				<DialogTrigger asChild>
					<Button
						variant="skeuoPrimary"
						className="flex h-9 cursor-pointer items-center justify-center rounded-[10px] px-4 text-xs font-bold"
					>
						<Plus className="mr-1.5 h-3.5 w-3.5" />
						New Semester
					</Button>
				</DialogTrigger>
			)}
			<DialogContent className="sm:max-w-[425px]">
				<DialogHeader className="space-y-1">
					<DialogTitle className="text-base font-semibold text-slate-900">
						Create Semester
					</DialogTitle>
					<DialogDescription className="text-sm text-slate-500">
						Add a new semester to track your academic progress.
					</DialogDescription>
				</DialogHeader>
				<form onSubmit={handleSubmit} className="space-y-4">
					<Field>
						<FieldLabel className="mb-1.5 block text-sm font-medium text-slate-700">
							Semester Name
						</FieldLabel>
						<Input
							placeholder="e.g. Semester 1, Fall 2024"
							value={name}
							onChange={(e) => setName(e.target.value)}
							className="h-10 rounded-[10px] border border-slate-200/90 bg-white px-3 text-sm text-slate-800 shadow-none transition-colors placeholder:text-slate-400 focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/20"
							disabled={loading}
						/>
						{error && (
							<div className="animate-in fade-in slide-in-from-top-1 duration-150">
								<FieldError className="text-destructive mt-2 text-sm">{error}</FieldError>
							</div>
						)}
					</Field>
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
							disabled={loading || !name.trim()}
							className="h-9 cursor-pointer rounded-[10px] px-4 text-xs font-bold disabled:opacity-50"
						>
							{loading ? (
								<span className="flex items-center gap-2">
									<span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
									Creating...
								</span>
							) : (
								"Create Semester"
							)}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
