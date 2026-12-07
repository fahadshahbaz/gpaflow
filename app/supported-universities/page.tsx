import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { getCurrentYear } from "@/lib/date";
import { UNIVERSITY_POLICIES } from "@/lib/grading/policies";
import { UniversityAccordionGroup, UniversityAccordionItem } from "./university-accordion";

export default async function SupportedUniversitiesPage() {
	const year = await getCurrentYear();

	return (
		<main className="min-h-screen bg-[#fafafa] px-6 py-16 text-slate-700 selection:bg-blue-50 sm:px-8">
			<div className="mx-auto max-w-3xl space-y-12">
				{/* Header */}
				<header className="space-y-6">
					<Link
						href="/"
						className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase transition-colors hover:text-slate-900"
					>
						<ArrowLeft className="h-3.5 w-3.5" /> Back to Home
					</Link>
					<div className="space-y-2">
						<h1 className="text-3xl font-semibold tracking-tight text-slate-900">
							Supported Universities
						</h1>
						<p className="max-w-[60ch] text-sm leading-relaxed text-slate-500">
							This page shows how different universities calculate your grades and GPAs.
						</p>
					</div>
				</header>

				{/* Accordion List */}
				<UniversityAccordionGroup defaultOpenSlug="gcuf_arts">
					{UNIVERSITY_POLICIES.map((uni, idx) => (
						<UniversityAccordionItem
							key={uni.slug}
							slug={uni.slug}
							index={idx}
							header={
								<div className="space-y-1 pr-4">
									<h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
										{uni.name}
										{uni.isNew ? (
											<span className="rounded-md border border-blue-100 bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-blue-600 uppercase">
												New
											</span>
										) : null}
									</h2>
									<p className="text-xs text-slate-400">{uni.description}</p>
								</div>
							}
						>
							<div className="space-y-6 border-t border-slate-100/90 bg-slate-50/20 p-4 sm:p-6">
								{/* Rules Grid */}
								<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
									<div className="rounded-xl border border-slate-100 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.01)]">
										<span className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
											Passing Mark
										</span>
										<span className="text-sm font-medium text-slate-800">{uni.passMark}</span>
									</div>
									<div className="rounded-xl border border-slate-100 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.01)]">
										<span className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
											Rounding Policy
										</span>
										<span className="text-sm font-medium text-slate-800">{uni.rounding}</span>
									</div>
									<div className="rounded-xl border border-slate-100 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.01)]">
										<span className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
											Engine Strategy
										</span>
										<span className="text-sm font-medium text-slate-800">{uni.calculation}</span>
									</div>
								</div>

								{/* Grade Table */}
								<div className="space-y-3">
									<span className="block pl-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
										Grade Point Equivalents
									</span>
									<div className="overflow-x-auto rounded-xl border border-slate-100 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.01)]">
										<table className="w-full border-collapse text-left text-xs">
											<thead>
												<tr className="border-b border-slate-100 bg-slate-50 font-semibold tracking-wider text-slate-400 uppercase">
													<th className="px-4 py-2.5">Grade</th>
													<th className="px-4 py-2.5">Marks Range</th>
													<th className="px-4 py-2.5">Grade Point (GP)</th>
												</tr>
											</thead>
											<tbody className="divide-y divide-slate-100 text-slate-700">
												{uni.gradeTable.map((row) => (
													<tr key={row.grade} className="hover:bg-slate-50/20">
														<td className="px-4 py-2 font-semibold text-slate-900">{row.grade}</td>
														<td className="px-4 py-2">{row.marks}</td>
														<td className="px-4 py-2 font-mono tabular-nums">{row.gp}</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								</div>
							</div>
						</UniversityAccordionItem>
					))}
				</UniversityAccordionGroup>

				<footer className="pt-8 text-center text-xs text-slate-400">
					<p>© {year} GPAFlow. Calculation methods align with official university guidelines.</p>
				</footer>
			</div>
		</main>
	);
}
