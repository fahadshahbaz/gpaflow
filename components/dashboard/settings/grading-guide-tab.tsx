"use client";

import { useState } from "react";
import { UNIVERSITY_POLICIES, UNIVERSITY_POLICY_MAP } from "@/lib/grading/policies";
import { cn } from "@/lib/utils";
import type { UniversitySlug } from "@/types/grading";

interface GradingGuideTabProps {
	activeUniversity: UniversitySlug;
}

export function GradingGuideTab({ activeUniversity }: GradingGuideTabProps) {
	const [previewSlug, setPreviewSlug] = useState<UniversitySlug>(activeUniversity);
	const policy = UNIVERSITY_POLICY_MAP[previewSlug];

	return (
		<div>
			<div className="border-b border-slate-200/80 pb-5">
				<h2 className="text-lg font-semibold text-slate-900">Grading Guide</h2>
				<p className="mt-0.5 text-sm text-slate-500">
					Review how your university converts marks to grade points, SGPA, and CGPA.
				</p>
			</div>

			<div className="divide-y divide-slate-200/70">
				{/* Policy & Grade Table Row */}
				<div className="flex flex-col gap-4 py-6 sm:flex-row sm:items-start sm:gap-8">
					<div className="space-y-3 sm:w-72 sm:shrink-0">
						<div>
							<span className="block text-sm font-medium text-slate-800">University policy</span>
							<p className="mt-1 text-sm text-slate-500">
								Select a university to inspect its passing mark, rounding rule, and grade table.
							</p>
						</div>

						<div className="flex flex-wrap gap-1.5">
							{UNIVERSITY_POLICIES.map((uni) => {
								const isPreview = previewSlug === uni.slug;
								const isActive = activeUniversity === uni.slug;
								return (
									<button
										key={uni.slug}
										type="button"
										title={isActive ? "Your active university" : undefined}
										onClick={() => setPreviewSlug(uni.slug)}
										className={cn(
											"inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
											isPreview
												? "border-blue-500 bg-blue-50 text-blue-700"
												: "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
										)}
									>
										{isActive && (
											<span
												aria-hidden="true"
												className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
											/>
										)}
										<span>{uni.shortName}</span>
										{isActive && <span className="sr-only"> (Your university)</span>}
									</button>
								);
							})}
						</div>
					</div>

					<div className="flex-1 space-y-4 sm:max-w-xl">
						<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
							<div className="rounded-[10px] border border-slate-200/80 bg-white px-3.5 py-2.5">
								<span className="block text-[11px] font-medium text-slate-400">Passing mark</span>
								<span className="mt-0.5 block text-sm font-semibold text-slate-800 tabular-nums">
									{policy.passMark}
								</span>
							</div>
							<div className="rounded-[10px] border border-slate-200/80 bg-white px-3.5 py-2.5 sm:col-span-2">
								<span className="block text-[11px] font-medium text-slate-400">Rounding</span>
								<span className="mt-0.5 block text-sm font-medium text-slate-800">
									{policy.rounding}
								</span>
							</div>
						</div>

						<p className="text-xs text-slate-500">
							{policy.calculation}. {policy.totalMarksNote}
						</p>

						<div className="overflow-hidden rounded-[12px] border border-slate-200/80 bg-white">
							<table className="w-full border-collapse text-left text-xs">
								<thead>
									<tr className="border-b border-slate-100 bg-slate-50/80 font-semibold text-slate-500">
										<th className="px-4 py-2.5">Grade</th>
										<th className="px-4 py-2.5">Marks Range</th>
										<th className="px-4 py-2.5">Grade Point (GP)</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-100 text-slate-700">
									{policy.gradeTable.map((row) => (
										<tr key={row.grade} className="hover:bg-slate-50/50">
											<td className="px-4 py-2 font-semibold text-slate-900">{row.grade}</td>
											<td className="px-4 py-2 tabular-nums">{row.marks}</td>
											<td className="px-4 py-2 font-mono tabular-nums">{row.gp}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</div>
				</div>

				{/* Formulas Row */}
				<div className="flex flex-col gap-4 py-6 sm:flex-row sm:items-start sm:gap-8">
					<div className="sm:w-72 sm:shrink-0">
						<span className="block text-sm font-medium text-slate-800">Calculation formulas</span>
						<p className="mt-1 text-sm text-slate-500">
							How individual subject marks roll up into SGPA and CGPA.
						</p>
					</div>

					<ul className="flex-1 space-y-2.5 text-sm text-slate-600 sm:max-w-xl">
						<li>
							<strong className="font-medium text-slate-800">Subject GP:</strong> Your marks are
							converted into a percentage, rounded by your university policy, and matched to a grade
							point from 0.00 to 4.00.
						</li>
						<li>
							<strong className="font-medium text-slate-800">SGPA:</strong> Each subject grade point
							is weighted by its credit hours and divided by the semester total, rounded to 2
							decimal places.
						</li>
						<li>
							<strong className="font-medium text-slate-800">CGPA:</strong> Each semester SGPA is
							weighted by that semester&apos;s credit hours and divided by your total credits,
							rounded to 2 decimal places.
						</li>
					</ul>
				</div>
			</div>
		</div>
	);
}
