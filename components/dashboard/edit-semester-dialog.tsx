"use client";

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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { updateSemester } from "@/lib/supabase/mutations";

interface EditSemesterDialogProps {
	semesterId: string;
	currentName: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onUpdateSemester?: (semesterId: string, name: string) => void;
}

export function EditSemesterDialog({
	semesterId,
	currentName,
	open,
	onOpenChange,
	onUpdateSemester,
}: EditSemesterDialogProps) {
	const [name, setName] = useState(currentName);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!name.trim() || name === currentName) {
			onOpenChange(false);
			return;
		}

		if (onUpdateSemester) {
			const trimmedName = name.trim();
			setError(null);
			onOpenChange(false);
			onUpdateSemester(semesterId, trimmedName);
			return;
		}

		setLoading(true);
		setError(null);

		try {
			const result = await updateSemester(semesterId, name);
			if (result?.error) {
				setError(result.error);
				return;
			}
			onOpenChange(false);
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : "Failed to update semester");
		} finally {
			setLoading(false);
		}
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-[425px]">
				<DialogHeader className="space-y-1">
					<DialogTitle className="text-base font-semibold text-slate-900">
						Edit Semester
					</DialogTitle>
					<DialogDescription className="text-sm text-slate-500">
						Update the name of this semester.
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
							onClick={() => onOpenChange(false)}
							disabled={loading}
							className="h-9 cursor-pointer rounded-[10px] border-slate-200/90 bg-white px-4 text-xs font-semibold text-slate-700 shadow-none hover:bg-slate-50 hover:text-slate-900"
						>
							Cancel
						</Button>
						<Button
							type="submit"
							variant="skeuoPrimary"
							disabled={loading || !name.trim() || name === currentName}
							className="h-9 cursor-pointer rounded-[10px] px-4 text-xs font-bold disabled:opacity-50"
						>
							{loading ? "Saving..." : "Save Changes"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
