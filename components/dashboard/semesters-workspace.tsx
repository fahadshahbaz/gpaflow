"use client";

import { AlertCircle, Plus, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useOptimistic, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
	applySemesterOptimisticAction,
	type OptimisticSubjectPayload,
	runOptimisticAction,
	type SemesterOptimisticAction,
} from "@/lib/optimistic/dashboard";
import {
	createSemester,
	createSubject,
	deleteSemester,
	deleteSubject,
	type MutationResult,
	type SubjectInput,
	updateSemester,
	updateSubject,
} from "@/lib/supabase/mutations";
import type { Semester, UniversitySlug } from "@/types/grading";
import { SemesterList } from "./semester-list";

const MAX_SEMESTERS = 8;

const AddSemesterDialog = dynamic(
	() => import("./add-semester-dialog").then((mod) => mod.AddSemesterDialog),
	{ ssr: false },
);

interface SemestersWorkspaceProps {
	semesters: Semester[];
	university: UniversitySlug;
}

export function SemestersWorkspace({ semesters, university }: SemestersWorkspaceProps) {
	const [optimisticSemesters, addOptimistic] = useOptimistic(
		semesters,
		applySemesterOptimisticAction,
	);
	const [, startTransition] = useTransition();
	const [error, setError] = useState<string | null>(null);
	const [hasOpenedAddSemester, setHasOpenedAddSemester] = useState(false);
	const [addSemesterOpen, setAddSemesterOpen] = useState(false);
	const isMaxSemestersReached = optimisticSemesters.length >= MAX_SEMESTERS;

	function dispatchOptimisticMutation(
		action: SemesterOptimisticAction,
		serverMutation: () => Promise<MutationResult>,
		fallbackError: string,
	) {
		setError(null);
		startTransition(async () => {
			await runOptimisticAction({
				applyOptimistic: () => addOptimistic(action),
				mutate: serverMutation,
				fallbackError,
				onError: setError,
			});
		});
	}

	function handleCreateSemester(name: string) {
		const tempId = `optimistic-sem-${crypto.randomUUID()}`;
		dispatchOptimisticMutation(
			{
				type: "add-semester",
				tempId,
				name,
				year: new Date().getFullYear(),
			},
			() => createSemester(name),
			"Failed to create semester",
		);
	}

	function handleUpdateSemester(semesterId: string, name: string) {
		dispatchOptimisticMutation(
			{ type: "edit-semester", semesterId, name },
			() => updateSemester(semesterId, name),
			"Failed to update semester",
		);
	}

	function handleDeleteSemester(semesterId: string) {
		dispatchOptimisticMutation(
			{ type: "delete-semester", semesterId },
			() => deleteSemester(semesterId),
			"Failed to delete semester",
		);
	}

	function handleCreateSubject(semesterId: string, data: SubjectInput) {
		const tempId = `optimistic-sub-${crypto.randomUUID()}`;
		dispatchOptimisticMutation(
			{
				type: "add-subject",
				semesterId,
				tempId,
				university,
				subject: data,
			},
			() => createSubject(semesterId, data),
			"Failed to add subject",
		);
	}

	function handleUpdateSubject(
		subjectId: string,
		semesterId: string,
		data: OptimisticSubjectPayload,
	) {
		dispatchOptimisticMutation(
			{
				type: "edit-subject",
				semesterId,
				subjectId,
				university,
				subject: data,
			},
			() => updateSubject(subjectId, semesterId, data),
			"Failed to update subject",
		);
	}

	function handleDeleteSubject(subjectId: string, semesterId: string) {
		dispatchOptimisticMutation(
			{
				type: "delete-subject",
				semesterId,
				subjectId,
				university,
			},
			() => deleteSubject(subjectId, semesterId),
			"Failed to delete subject",
		);
	}

	return (
		<div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
			{/* Page Header */}
			<div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end">
				<div>
					<h1 className="text-3xl font-light text-slate-800">
						<span className="font-medium">Semesters</span>
					</h1>
					<p className="mt-1 text-sm text-slate-500">Your semester-wise performance</p>
				</div>
				{isMaxSemestersReached ? (
					<Button
						disabled
						className="flex h-9 items-center justify-center rounded-[10px] border border-slate-200 bg-slate-100 px-4 text-xs font-bold text-slate-400 opacity-60"
						title="Maximum of 8 semesters reached"
					>
						<Plus className="mr-1.5 h-3.5 w-3.5" />
						New Semester
					</Button>
				) : (
					<Button
						variant="skeuoPrimary"
						onClick={() => {
							setHasOpenedAddSemester(true);
							setAddSemesterOpen(true);
						}}
						className="flex h-9 cursor-pointer items-center justify-center rounded-[10px] px-4 text-xs font-bold"
					>
						<Plus className="mr-1.5 h-3.5 w-3.5" />
						New Semester
					</Button>
				)}
			</div>

			{hasOpenedAddSemester ? (
				<AddSemesterDialog
					semesterCount={optimisticSemesters.length}
					open={addSemesterOpen}
					onOpenChange={setAddSemesterOpen}
					onCreateSemester={handleCreateSemester}
				/>
			) : null}

			{error && (
				<div
					role="alert"
					className="mb-5 flex items-center justify-between gap-3 rounded-[10px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
				>
					<div className="flex items-center gap-2">
						<AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
						<span>{error}</span>
					</div>
					<button
						type="button"
						onClick={() => setError(null)}
						aria-label="Dismiss error"
						className="cursor-pointer rounded-[8px] p-1 text-rose-500 hover:bg-rose-100 hover:text-rose-700"
					>
						<X className="h-4 w-4" />
					</button>
				</div>
			)}

			<SemesterList
				semesters={optimisticSemesters}
				university={university}
				onUpdateSemester={handleUpdateSemester}
				onDeleteSemester={handleDeleteSemester}
				onCreateSubject={handleCreateSubject}
				onUpdateSubject={handleUpdateSubject}
				onDeleteSubject={handleDeleteSubject}
			/>
		</div>
	);
}
