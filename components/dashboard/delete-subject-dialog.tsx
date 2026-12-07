"use client";

import { useState } from "react";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { deleteSubject } from "@/lib/supabase/mutations";

interface DeleteSubjectDialogProps {
	subjectId: string;
	subjectName: string;
	semesterId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onDeleteSubject?: (subjectId: string, semesterId: string) => void;
}

export function DeleteSubjectDialog({
	subjectId,
	subjectName,
	semesterId,
	open,
	onOpenChange,
	onDeleteSubject,
}: DeleteSubjectDialogProps) {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleDelete() {
		if (onDeleteSubject) {
			setError(null);
			onOpenChange(false);
			onDeleteSubject(subjectId, semesterId);
			return;
		}

		setLoading(true);
		setError(null);

		try {
			const result = await deleteSubject(subjectId, semesterId);
			if (result?.error) {
				setError(result.error);
				return;
			}
			onOpenChange(false);
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : "Failed to delete subject");
		} finally {
			setLoading(false);
		}
	}

	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent className="sm:max-w-[425px]">
				<AlertDialogHeader className="place-items-start space-y-1 text-left">
					<AlertDialogTitle className="text-base font-semibold text-slate-900">
						Delete Subject
					</AlertDialogTitle>
					<AlertDialogDescription className="text-sm text-slate-500">
						This action cannot be undone
					</AlertDialogDescription>
				</AlertDialogHeader>

				<div className="space-y-3">
					<p className="text-sm text-slate-600">
						Are you sure you want to delete{" "}
						<span className="font-medium text-slate-900">{subjectName}</span>? This will permanently
						remove this subject and recalculate your semester GPA.
					</p>

					{error && (
						<p className="animate-in fade-in slide-in-from-top-1 rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 duration-150">
							{error}
						</p>
					)}
				</div>

				<AlertDialogFooter className="gap-2">
					<AlertDialogCancel
						disabled={loading}
						className="h-9 cursor-pointer rounded-[10px] border-slate-200/90 bg-white px-4 text-xs font-semibold text-slate-700 shadow-none hover:bg-slate-50 hover:text-slate-900"
					>
						Cancel
					</AlertDialogCancel>
					<AlertDialogAction
						onClick={handleDelete}
						disabled={loading}
						className="h-9 cursor-pointer rounded-[10px] bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
					>
						{loading ? (
							<span className="flex items-center gap-2">
								<span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
								Deleting...
							</span>
						) : (
							"Delete Subject"
						)}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
