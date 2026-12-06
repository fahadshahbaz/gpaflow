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
		<div className="mx-auto max-w-400 px-4 py-8 sm:px-6">
			{/* Page Header */}
			<div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
				<div>
					<h1 className="text-3xl font-light text-gray-900">
						<span className="font-medium">Semesters</span>
					</h1>
					<p className="mt-1 text-gray-500">Manage your academic records and subjects</p>
				</div>
				{isMaxSemestersReached ? (
					<Button
						disabled
						className="flex h-9 items-center justify-center rounded-xl border border-slate-200/60 bg-slate-100 px-4 text-xs font-extrabold text-slate-400 opacity-50"
						title="Maximum of 8 semesters reached"
					>
						<Plus className="mr-1.5 h-4 w-4" />
						New Semester
					</Button>
				) : (
					<Button
						variant="skeuoPrimary"
						onClick={() => {
							setHasOpenedAddSemester(true);
							setAddSemesterOpen(true);
						}}
						className="flex h-9 cursor-pointer items-center justify-center rounded-xl px-4 text-xs font-extrabold"
					>
						<Plus className="mr-1.5 h-4 w-4" />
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
					className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
				>
					<div className="flex items-center gap-2">
						<AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
						<span>{error}</span>
					</div>
					<button
						type="button"
						onClick={() => setError(null)}
						aria-label="Dismiss error"
						className="cursor-pointer rounded-lg p-1 text-rose-500 hover:bg-rose-100 hover:text-rose-700"
					>
						<X className="h-4 w-4" />
					</button>
				</div>
			)}

			{/* Semester List */}
			<div className="rounded-3xl border border-slate-200/60 bg-[#f8fafc] p-4 shadow-[inset_0_1.5px_3.5px_rgba(0,0,0,0.04)] sm:p-6">
				<div className="mb-6">
					<h2 className="text-lg font-semibold text-gray-900">Academic Records</h2>
					<p className="text-sm text-gray-500">
						{optimisticSemesters.length === 0
							? "No semesters added yet. Add your first semester to get started."
							: `${optimisticSemesters.length} semester${optimisticSemesters.length > 1 ? "s" : ""} • Your semester-wise performance`}
					</p>
				</div>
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
		</div>
	);
}
