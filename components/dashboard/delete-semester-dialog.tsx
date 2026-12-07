"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { deleteSemester } from "@/lib/supabase/mutations";

interface DeleteSemesterDialogProps {
	semesterId: string;
	semesterName: string;
	subjectCount: number;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onDeleteSemester?: (semesterId: string) => void;
}

export function DeleteSemesterDialog({
	semesterId,
	semesterName,
	subjectCount,
	open,
	onOpenChange,
	onDeleteSemester,
}: DeleteSemesterDialogProps) {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleDelete() {
		if (onDeleteSemester) {
			setError(null);
			onOpenChange(false);
			onDeleteSemester(semesterId);
			return;
		}

		setLoading(true);
		setError(null);

		try {
			const result = await deleteSemester(semesterId);
			if (result?.error) {
				setError(result.error);
				return;
			}
			onOpenChange(false);
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : "Failed to delete semester");
		} finally {
			setLoading(false);
		}
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-[425px]">
				<DialogHeader className="space-y-1">
					<DialogTitle className="text-base font-semibold text-slate-900">
						Delete Semester
					</DialogTitle>
					<DialogDescription className="pt-1 text-sm text-slate-500">
						Are you sure you want to delete{" "}
						<span className="font-medium text-slate-900">{semesterName}</span>?
						{subjectCount > 0 && (
							<span className="mt-2 block text-xs text-rose-600">
								This will also delete {subjectCount} subject
								{subjectCount > 1 ? "s" : ""} associated with this semester.
							</span>
						)}
					</DialogDescription>
				</DialogHeader>
				{error && (
					<p className="rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
						{error}
					</p>
				)}
				<DialogFooter className="gap-2 pt-1">
					<Button
						type="button"
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={loading}
						className="h-9 cursor-pointer rounded-[10px] border-slate-200/90 bg-white px-4 text-xs font-semibold text-slate-700 shadow-none hover:bg-slate-50 hover:text-slate-900"
					>
						Cancel
					</Button>
					<Button
						type="button"
						onClick={handleDelete}
						disabled={loading}
						className="h-9 cursor-pointer rounded-[10px] bg-rose-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
					>
						<Trash2 className="mr-1.5 h-3.5 w-3.5" />
						{loading ? "Deleting..." : "Delete"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
