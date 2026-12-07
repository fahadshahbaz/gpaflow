"use client";

import {
	BookOpen,
	ChevronDown,
	ChevronRight,
	MoreVertical,
	Pencil,
	Plus,
	Trash2,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { OptimisticSubjectPayload } from "@/lib/optimistic/dashboard";
import type { SubjectInput } from "@/lib/supabase/mutations";
import type { Semester, Subject, UniversitySlug } from "@/types/grading";

const AddSubjectDialog = dynamic(
	() => import("./add-subject-dialog").then((mod) => mod.AddSubjectDialog),
	{ ssr: false },
);
const EditSemesterDialog = dynamic(
	() => import("./edit-semester-dialog").then((mod) => mod.EditSemesterDialog),
	{ ssr: false },
);
const DeleteSemesterDialog = dynamic(
	() => import("./delete-semester-dialog").then((mod) => mod.DeleteSemesterDialog),
	{ ssr: false },
);
const EditSubjectDialog = dynamic(
	() => import("./edit-subject-dialog").then((mod) => mod.EditSubjectDialog),
	{ ssr: false },
);
const DeleteSubjectDialog = dynamic(
	() => import("./delete-subject-dialog").then((mod) => mod.DeleteSubjectDialog),
	{ ssr: false },
);

interface SemesterListProps {
	semesters: Semester[];
	university: UniversitySlug;
	onUpdateSemester?: (semesterId: string, name: string) => void;
	onDeleteSemester?: (semesterId: string) => void;
	onCreateSubject?: (semesterId: string, data: SubjectInput) => void;
	onUpdateSubject?: (subjectId: string, semesterId: string, data: OptimisticSubjectPayload) => void;
	onDeleteSubject?: (subjectId: string, semesterId: string) => void;
}

export function SemesterList({
	semesters,
	university,
	onUpdateSemester,
	onDeleteSemester,
	onCreateSubject,
	onUpdateSubject,
	onDeleteSubject,
}: SemesterListProps) {
	const [addingSubjectSemester, setAddingSubjectSemester] = useState<{
		id: string;
		name: string;
	} | null>(null);
	const [editingSemester, setEditingSemester] = useState<Semester | null>(null);
	const [deletingSemester, setDeletingSemester] = useState<Semester | null>(null);
	const [editingSubject, setEditingSubject] = useState<{
		subject: Subject;
		semesterId: string;
	} | null>(null);
	const [deletingSubject, setDeletingSubject] = useState<{
		subject: Subject;
		semesterId: string;
	} | null>(null);
	const [expandedSemesters, setExpandedSemesters] = useState<number[]>(() => {
		const latest = semesters[semesters.length - 1]?.semester_number;
		return latest !== undefined ? [latest] : [];
	});
	const sectionRefs = useRef<Record<number, HTMLElement | null>>({});

	function scrollSectionIfNeeded(semesterNumber: number, behavior: ScrollBehavior) {
		const sectionEl = sectionRefs.current[semesterNumber];
		if (!sectionEl) return;

		const rect = sectionEl.getBoundingClientRect();
		const topSafeMargin = 88;
		const bottomSafeMargin = window.innerHeight - 16;

		if (rect.top < topSafeMargin || rect.bottom > bottomSafeMargin) {
			sectionEl.scrollIntoView({ behavior, block: "nearest" });
		}
	}

	const toggleExpanded = (semesterNumber: number) => {
		const willExpand = !expandedSemesters.includes(semesterNumber);
		setExpandedSemesters((prev) =>
			willExpand ? [...prev, semesterNumber] : prev.filter((num) => num !== semesterNumber),
		);

		if (willExpand && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			requestAnimationFrame(() => scrollSectionIfNeeded(semesterNumber, "auto"));
		}
	};

	if (semesters.length === 0) {
		return (
			<div className="rounded-[12px] border border-slate-200/80 bg-white py-16 text-center">
				<div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-[10px] bg-slate-100 text-slate-400">
					<BookOpen className="h-6 w-6" />
				</div>
				<h2 className="text-base font-medium text-slate-900">No semesters yet</h2>
				<p className="mx-auto mt-1 max-w-xs text-sm text-slate-500">
					Start tracking your academic journey by adding your first semester.
				</p>
			</div>
		);
	}

	return (
		<>
			<div className="space-y-3">
				{semesters.map((semester, index) => {
					const isCurrentExpanded = expandedSemesters.includes(semester.semester_number);
					const isSemesterPending = semester.id.startsWith("optimistic-");

					return (
						<section
							key={semester.id}
							ref={(el) => {
								sectionRefs.current[semester.semester_number] = el;
							}}
							className="t-acc scroll-mt-24 scroll-mb-6 overflow-hidden rounded-[12px] border border-slate-200/80 bg-white"
							data-open={isCurrentExpanded}
						>
							{/* Semester Row Header */}
							<div className="flex items-center justify-between gap-2 px-4 py-3.5 transition-colors hover:bg-slate-50/60">
								<button
									type="button"
									aria-expanded={isCurrentExpanded}
									onClick={() => toggleExpanded(semester.semester_number)}
									className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 text-left focus-visible:outline-none"
								>
									<div className="flex min-w-0 items-center gap-3">
										<span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-slate-100 text-xs font-semibold text-slate-600 tabular-nums">
											{index + 1}
										</span>
										<div className="min-w-0">
											<div className="flex items-center gap-2">
												<span className="truncate text-sm font-semibold text-slate-900">
													{semester.name}
												</span>
												{isSemesterPending && (
													<span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-600">
														Syncing…
													</span>
												)}
											</div>
											<p className="text-xs text-slate-400 tabular-nums">
												{semester.year}
												<span className="sm:hidden"> · {semester.total_credit_hours} CH</span>
											</p>
										</div>
									</div>

									<div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
										<span className="hidden text-xs font-medium text-slate-500 tabular-nums sm:inline">
											{semester.total_credit_hours} Credits
										</span>
										<span className="rounded-[8px] border border-blue-200/80 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-blue-700 tabular-nums">
											{semester.sgpa.toFixed(2)} SGPA
										</span>
										<ChevronDown
											aria-hidden="true"
											className="t-acc-chevron h-4 w-4 text-slate-400"
										/>
									</div>
								</button>

								{/* Semester Edit / Delete Menu */}
								{!isSemesterPending && (
									<DropdownMenu>
										<DropdownMenuTrigger asChild>
											<button
												type="button"
												className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
												aria-label={`More options for ${semester.name}`}
											>
												<MoreVertical className="h-4 w-4" />
											</button>
										</DropdownMenuTrigger>
										<DropdownMenuContent
											align="end"
											className="z-50 min-w-[140px] rounded-[10px] border border-slate-200 bg-white p-1 shadow-lg"
										>
											<DropdownMenuItem
												onClick={() => setEditingSemester(semester)}
												className="cursor-pointer rounded-[8px] text-sm"
											>
												<Pencil className="mr-2 h-4 w-4 text-slate-400" />
												Edit
											</DropdownMenuItem>
											<DropdownMenuItem
												variant="destructive"
												onClick={() => setDeletingSemester(semester)}
												className="cursor-pointer rounded-[8px] text-sm"
											>
												<Trash2 className="mr-2 h-4 w-4" />
												Delete
											</DropdownMenuItem>
										</DropdownMenuContent>
									</DropdownMenu>
								)}
							</div>

							{/* Expandable Subjects Panel */}
							<div
								className="t-acc-panel"
								onTransitionEnd={(e) => {
									if (
										e.target === e.currentTarget &&
										e.propertyName === "grid-template-rows" &&
										isCurrentExpanded
									) {
										scrollSectionIfNeeded(semester.semester_number, "smooth");
									}
								}}
							>
								<div className="t-acc-panel-inner border-t border-slate-200/70 bg-white">
									{semester.subjects.length === 0 ? (
										<div className="px-4 py-8 text-center">
											<p className="mb-3 text-sm text-slate-500">
												No subjects added to this semester yet
											</p>
											{!isSemesterPending && (
												<Button
													variant="ghost"
													size="sm"
													onClick={() =>
														setAddingSubjectSemester({ id: semester.id, name: semester.name })
													}
													className="h-8 cursor-pointer rounded-[8px] px-3 text-xs font-semibold text-blue-600 hover:bg-blue-50 hover:text-blue-700"
												>
													Add subject
													<ChevronRight className="ml-1 h-3.5 w-3.5" />
												</Button>
											)}
										</div>
									) : (
										<>
											<div className="w-full overflow-x-auto">
												<table className="w-full border-collapse text-left text-xs">
													<thead>
														<tr className="border-b border-slate-100 bg-slate-50/70 font-semibold text-slate-500">
															<th className="px-3 py-2.5 sm:px-4">Subject</th>
															<th className="hidden px-3 py-2.5 sm:table-cell sm:px-4">Marks</th>
															<th className="hidden px-3 py-2.5 sm:table-cell sm:px-4">Credits</th>
															<th className="px-2 py-2.5 sm:px-4">Grade</th>
															<th className="px-2 py-2.5 sm:px-4">GP</th>
															<th className="py-2.5 pr-3 pl-2 text-right sm:px-4">
																<span className="sr-only">Actions</span>
															</th>
														</tr>
													</thead>
													<tbody className="divide-y divide-slate-100 text-slate-700">
														{semester.subjects.map((subject) => {
															const isSubjectPending = subject.id.startsWith("optimistic-");
															const resolvedTotalMarks =
																subject.total_marks ??
																(university === "gcwuf" ? subject.credit_hours * 20 : 100);

															return (
																<tr key={subject.id} className="hover:bg-slate-50/60">
																	<td className="px-3 py-2.5 font-medium text-slate-900 sm:px-4">
																		<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
																			<span className="min-w-0 break-words">{subject.name}</span>
																			{isSubjectPending && (
																				<span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-600">
																					Syncing…
																				</span>
																			)}
																		</div>
																		<div className="mt-0.5 text-[11px] font-normal text-slate-400 tabular-nums sm:hidden">
																			{subject.obtained_marks}/{resolvedTotalMarks} ·{" "}
																			{subject.credit_hours} CH
																		</div>
																	</td>
																	<td className="hidden px-3 py-2.5 whitespace-nowrap text-slate-500 tabular-nums sm:table-cell sm:px-4">
																		{subject.obtained_marks} / {resolvedTotalMarks}
																	</td>
																	<td className="hidden px-3 py-2.5 whitespace-nowrap text-slate-500 tabular-nums sm:table-cell sm:px-4">
																		{subject.credit_hours} CH
																	</td>
																	<td className="px-2 py-2.5 sm:px-4">
																		<span className="inline-flex min-w-7 items-center justify-center rounded-[6px] border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-800">
																			{subject.letter_grade}
																		</span>
																	</td>
																	<td className="px-2 py-2.5 font-mono text-slate-700 tabular-nums sm:px-4">
																		{subject.grade_point.toFixed(2)}
																	</td>
																	<td className="py-2.5 pr-3 pl-2 text-right sm:px-4">
																		{!isSubjectPending && (
																			<div className="inline-flex items-center gap-1">
																				<button
																					type="button"
																					onClick={() =>
																						setEditingSubject({
																							subject,
																							semesterId: semester.id,
																						})
																					}
																					aria-label={`Edit ${subject.name}`}
																					className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[7px] text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
																				>
																					<Pencil className="h-3.5 w-3.5" />
																				</button>
																				<button
																					type="button"
																					onClick={() =>
																						setDeletingSubject({
																							subject,
																							semesterId: semester.id,
																						})
																					}
																					aria-label={`Delete ${subject.name}`}
																					className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[7px] text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
																				>
																					<Trash2 className="h-3.5 w-3.5" />
																				</button>
																			</div>
																		)}
																	</td>
																</tr>
															);
														})}
													</tbody>
												</table>
											</div>

											<div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/40 px-4 py-2.5">
												<span className="text-xs text-slate-400 tabular-nums">
													{semester.subjects.length} subject
													{semester.subjects.length === 1 ? "" : "s"}
												</span>
												{!isSemesterPending && (
													<button
														type="button"
														onClick={() =>
															setAddingSubjectSemester({ id: semester.id, name: semester.name })
														}
														className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-700"
													>
														<Plus className="h-3.5 w-3.5" />
														Add Subject
													</button>
												)}
											</div>
										</>
									)}
								</div>
							</div>
						</section>
					);
				})}
			</div>

			{/* Semester Dialogs */}
			{editingSemester ? (
				<EditSemesterDialog
					semesterId={editingSemester.id}
					currentName={editingSemester.name}
					open={!!editingSemester}
					onOpenChange={(open) => !open && setEditingSemester(null)}
					onUpdateSemester={onUpdateSemester}
				/>
			) : null}

			{deletingSemester ? (
				<DeleteSemesterDialog
					semesterId={deletingSemester.id}
					semesterName={deletingSemester.name}
					subjectCount={deletingSemester.subjects.length}
					open={!!deletingSemester}
					onOpenChange={(open) => !open && setDeletingSemester(null)}
					onDeleteSemester={onDeleteSemester}
				/>
			) : null}

			{/* Subject Dialogs */}
			{addingSubjectSemester ? (
				<AddSubjectDialog
					semesterId={addingSubjectSemester.id}
					semesterName={addingSubjectSemester.name}
					university={university}
					open={!!addingSubjectSemester}
					onOpenChange={(open) => !open && setAddingSubjectSemester(null)}
					onCreateSubject={onCreateSubject}
				/>
			) : null}

			{editingSubject ? (
				<EditSubjectDialog
					subject={editingSubject.subject}
					semesterId={editingSubject.semesterId}
					university={university}
					open={!!editingSubject}
					onOpenChange={(open) => !open && setEditingSubject(null)}
					onUpdateSubject={onUpdateSubject}
				/>
			) : null}

			{deletingSubject ? (
				<DeleteSubjectDialog
					subjectId={deletingSubject.subject.id}
					subjectName={deletingSubject.subject.name}
					semesterId={deletingSubject.semesterId}
					open={!!deletingSubject}
					onOpenChange={(open) => !open && setDeletingSubject(null)}
					onDeleteSubject={onDeleteSubject}
				/>
			) : null}
		</>
	);
}
