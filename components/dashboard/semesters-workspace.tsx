"use client";

import { AlertCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import {
	applySemesterOptimisticAction,
	type OptimisticSubjectPayload,
	type SemesterOptimisticAction,
} from "@/lib/optimistic/dashboard";
import {
	createSemester,
	createSubject,
	deleteSemester,
	deleteSubject,
	type SubjectInput,
	updateSemester,
	updateSubject,
} from "@/lib/supabase/mutations";
import type { Semester, UniversitySlug } from "@/types/grading";
import { AddSemesterDialog } from "./add-semester-dialog";
import { SemesterList } from "./semester-list";

interface SemestersWorkspaceProps {
	semesters: Semester[];
	university: UniversitySlug;
}

export function SemestersWorkspace({ semesters, university }: SemestersWorkspaceProps) {
	const router = useRouter();
	const [optimisticSemesters, addOptimistic] = useOptimistic(
		semesters,
		applySemesterOptimisticAction,
	);
	const [, startTransition] = useTransition();
	const [error, setError] = useState<string | null>(null);

	function runOptimisticMutation(
		action: SemesterOptimisticAction,
		serverMutation: () => Promise<void>,
		fallbackMessage: string,
	) {
		setError(null);
		startTransition(async () => {
			addOptimistic(action);
			try {
				await serverMutation();
				router.refresh();
			} catch (err: unknown) {
				setError(err instanceof Error && err.message ? err.message : fallbackMessage);
			}
		});
	}

	function handleCreateSemester(name: string) {
		const tempId = `optimistic-sem-${crypto.randomUUID()}`;
		runOptimisticMutation(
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
		runOptimisticMutation(
			{ type: "edit-semester", semesterId, name },
			() => updateSemester(semesterId, name),
			"Failed to update semester",
		);
	}

	function handleDeleteSemester(semesterId: string) {
		runOptimisticMutation(
			{ type: "delete-semester", semesterId },
			() => deleteSemester(semesterId),
			"Failed to delete semester",
		);
	}

	function handleCreateSubject(semesterId: string, data: SubjectInput) {
		const tempId = `optimistic-sub-${crypto.randomUUID()}`;
		runOptimisticMutation(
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
		runOptimisticMutation(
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
		runOptimisticMutation(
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
				<AddSemesterDialog
					semesterCount={optimisticSemesters.length}
					onCreateSemester={handleCreateSemester}
				/>
			</div>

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
