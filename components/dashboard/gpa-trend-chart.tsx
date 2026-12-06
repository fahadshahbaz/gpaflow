"use client";

import { TrendingUp } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import type { Semester } from "@/types/grading";
import {
	buildConnectorAreaPath,
	buildGpaTrendPoints,
	getBarPresentation,
	getTooltipPlacement,
	reduceChartActiveIndex,
} from "./gpa-trend-chart-model";

interface GPATrendChartProps {
	semesters: Semester[];
	targetGpa?: number;
	defaultActiveIndex?: number | null;
}

export function GPATrendChart({ semesters, defaultActiveIndex = null }: GPATrendChartProps) {
	const [activeIndex, setActiveIndex] = useState<number | null>(defaultActiveIndex);
	const lastPointerTypeRef = useRef<string>("mouse");
	const isTouchFocusPendingRef = useRef(false);
	const gradientId = useId();
	const tooltipId = useId();

	const chartData = useMemo(() => buildGpaTrendPoints(semesters), [semesters]);
	const connectorPath = useMemo(() => buildConnectorAreaPath(chartData), [chartData]);

	const hasData = chartData.length > 0;
	const resolvedActiveIndex =
		activeIndex !== null && activeIndex >= 0 && activeIndex < chartData.length ? activeIndex : null;
	const activePoint = resolvedActiveIndex !== null ? chartData[resolvedActiveIndex] : null;
	const tooltipPlacement = activePoint ? getTooltipPlacement(activePoint) : null;

	return (
		<div className="card-skeuo flex h-full flex-col justify-between rounded-[32px] p-5">
			{/* Header */}
			<div className="mb-2.5 flex items-start justify-between select-none">
				<div>
					<h3 className="text-lg font-semibold text-slate-800">GPA Progression</h3>
					<p className="text-sm font-normal text-slate-500">Semester-wise performance tracking</p>
				</div>
				<div className="icon-skeuo-raised flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-slate-200/80 text-slate-400/90 shadow-[inset_0_1px_0_#ffffff,0_2px_4px_rgba(0,0,0,0.02)]">
					<TrendingUp className="h-4.5 w-4.5" />
				</div>
			</div>

			{hasData ? (
				<div className="relative mt-1.5 flex min-h-[175px] flex-1 flex-col justify-between">
					<div className="relative mt-1 h-[135px] w-full">
						{/* Baseline Shelf */}
						<div className="absolute right-0 bottom-0 left-0 z-0 h-[1.5px] rounded-full bg-slate-200/70" />

						{/* Native SVG + HTML Chart */}
						<div className="absolute inset-x-0 top-[15px] bottom-0 z-10">
							{connectorPath && (
								<svg
									className="pointer-events-none absolute inset-0 h-full w-full"
									viewBox="0 0 1000 120"
									preserveAspectRatio="none"
									aria-hidden="true"
								>
									<defs>
										<linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
											<stop offset="0%" stopColor="var(--primary)" stopOpacity={0.08} />
											<stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
										</linearGradient>
									</defs>
									<path d={connectorPath} fill={`url(#${gradientId})`} />
								</svg>
							)}

							{/* Floating Pill Tooltip */}
							{activePoint && tooltipPlacement && (
								<div
									id={tooltipId}
									role="tooltip"
									className="animate-in fade-in pointer-events-none absolute inset-x-0 z-20 duration-150 select-none"
									style={{
										bottom: `calc(${tooltipPlacement.bottomPct}% + 4px)`,
									}}
								>
									<div
										className={`absolute bottom-[26px] flex items-center gap-2.5 rounded-full border border-slate-800 bg-slate-900/95 px-4 py-1.5 text-[11px] font-medium whitespace-nowrap text-slate-100 shadow-[0_12px_30px_rgba(15,23,42,0.25)] backdrop-blur-md ${
											tooltipPlacement.align === "left"
												? "left-0"
												: tooltipPlacement.align === "right"
													? "right-0"
													: "-translate-x-1/2"
										}`}
										style={
											tooltipPlacement.align === "center"
												? { left: `${tooltipPlacement.pointerLeftPct}%` }
												: undefined
										}
									>
										<span className="font-bold text-white">{activePoint.semester}</span>
										<span className="h-3 w-[1px] bg-slate-800" />
										<span className="flex items-center gap-1">
											<span className="font-normal text-slate-400">SGPA:</span>
											<span className="text-primary-foreground font-semibold">
												{activePoint.sgpa.toFixed(2)}
											</span>
										</span>
										<span className="h-3 w-[1px] bg-slate-800" />
										<span className="flex items-center gap-1">
											<span className="font-normal text-slate-400">CGPA:</span>
											<span className="font-semibold text-slate-200">
												{activePoint.cgpa.toFixed(2)}
											</span>
										</span>
									</div>
									{/* Hollow pointer dot */}
									<div
										className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center"
										style={{ left: `${tooltipPlacement.pointerLeftPct}%` }}
									>
										<div className="h-2.5 w-[1px] bg-slate-400/50" />
										<div className="border-primary mt-0.5 h-2 w-2 animate-pulse rounded-full border bg-white shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
									</div>
								</div>
							)}

							{/* Semester Bars */}
							<div
								className="relative z-10 flex h-full w-full items-end"
								onPointerLeave={(e) =>
									setActiveIndex((prev) =>
										reduceChartActiveIndex(prev, {
											type: "pointerLeave",
											pointerType: e.pointerType,
										}),
									)
								}
								onBlur={(e) => {
									if (!e.currentTarget.contains(e.relatedTarget)) {
										setActiveIndex((prev) => reduceChartActiveIndex(prev, { type: "blur" }));
									}
								}}
							>
								{chartData.map((item, index) => {
									const visual = getBarPresentation(index, chartData.length, resolvedActiveIndex);

									return (
										<button
											key={item.name}
											type="button"
											className="group flex h-full flex-1 cursor-pointer items-end justify-center px-[3px] focus:outline-none"
											aria-label={`${item.semester} (${item.name}): SGPA ${item.sgpa.toFixed(2)}, CGPA ${item.cgpa.toFixed(2)}`}
											aria-describedby={visual.isActive ? tooltipId : undefined}
											onPointerDown={(e) => {
												lastPointerTypeRef.current = e.pointerType;
												isTouchFocusPendingRef.current = e.pointerType === "touch";
											}}
											onPointerCancel={() => {
												lastPointerTypeRef.current = "mouse";
												isTouchFocusPendingRef.current = false;
											}}
											onPointerEnter={(e) =>
												setActiveIndex((prev) =>
													reduceChartActiveIndex(prev, {
														type: "pointerEnter",
														index,
														pointerType: e.pointerType,
													}),
												)
											}
											onClick={(e) => {
												const isTouchTap = lastPointerTypeRef.current === "touch" && e.detail > 0;
												lastPointerTypeRef.current = "mouse";
												isTouchFocusPendingRef.current = false;
												setActiveIndex((prev) =>
													reduceChartActiveIndex(prev, {
														type: "click",
														index,
														isTouchTap,
													}),
												);
											}}
											onFocus={() => {
												const isTouch = isTouchFocusPendingRef.current;
												isTouchFocusPendingRef.current = false;
												setActiveIndex((prev) =>
													reduceChartActiveIndex(prev, { type: "focus", index, isTouch }),
												);
											}}
											onKeyDown={(e) => {
												lastPointerTypeRef.current = "mouse";
												isTouchFocusPendingRef.current = false;
												if (e.key === "Escape") {
													setActiveIndex((prev) =>
														reduceChartActiveIndex(prev, { type: "escape" }),
													);
												}
											}}
										>
											<span
												className={`group-focus-visible:ring-primary/40 block w-full max-w-[48px] rounded-t-[4px] transition-all duration-300 group-focus-visible:ring-2 group-focus-visible:ring-offset-1 ${
													item.heightPct > 0 ? "border border-b-0" : "border-0"
												}`}
												style={{
													height: `${item.heightPct}%`,
													opacity: visual.opacity,
													borderColor: visual.useFadedGradient ? "#cbd5e1" : "var(--primary)",
													backgroundImage: visual.useFadedGradient
														? "linear-gradient(180deg, rgba(226, 232, 240, 0.4) 0%, rgba(203, 213, 225, 0.2) 100%)"
														: "linear-gradient(180deg, var(--primary) 0%, #1d4ed8 100%)",
												}}
											/>
										</button>
									);
								})}
							</div>
						</div>
					</div>

					{/* Bottom Labels showing Semester numbers S1, S2, etc. and SGPA values */}
					<div className="mt-2.5 flex w-full justify-between border-t border-slate-100/90 pt-2 select-none">
						{chartData.map((item, index) => {
							const visual = getBarPresentation(index, chartData.length, resolvedActiveIndex);

							return (
								<div
									key={item.name}
									className="flex flex-1 flex-col items-center justify-center px-[3px] text-center transition-all duration-300"
									style={{ opacity: visual.labelOpacity }}
								>
									<span
										className={`text-[10px] font-bold ${visual.isLatest ? "text-primary" : "text-slate-400"}`}
									>
										{item.name}
									</span>
									<span
										className={`mt-0.5 text-xs font-semibold ${visual.isLatest ? "text-primary font-bold" : "font-medium text-slate-600"}`}
									>
										{item.sgpa.toFixed(2)}
									</span>
								</div>
							);
						})}
					</div>
				</div>
			) : (
				/* No-Data Mock Preview Grid with faint background lines and SVG curves */
				<div className="relative flex h-[254px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-100 bg-slate-50/20">
					{/* Mock Background Grid Lines */}
					<div className="pointer-events-none absolute inset-0 grid grid-cols-6 grid-rows-4 opacity-[0.06]">
						{Array.from({ length: 24 }).map((_, i) => (
							<div key={i} className="border-r border-b border-dashed border-slate-400" />
						))}
					</div>

					{/* Faint Mock Chart Path */}
					<svg
						className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.04]"
						viewBox="0 0 100 100"
						preserveAspectRatio="none"
						role="img"
						aria-label="Decorative Mock Chart Path"
					>
						<title>Decorative Mock Chart Path</title>
						{/* Mock bars */}
						<rect x="10" y="60" width="8" height="40" fill="var(--primary)" rx="1.5" />
						<rect x="25" y="45" width="8" height="55" fill="var(--primary)" rx="1.5" />
						<rect x="40" y="55" width="8" height="45" fill="var(--primary)" rx="1.5" />
						<rect x="55" y="30" width="8" height="70" fill="var(--primary)" rx="1.5" />
						<rect x="70" y="40" width="8" height="60" fill="var(--primary)" rx="1.5" />
						<rect x="85" y="20" width="8" height="80" fill="var(--primary)" rx="1.5" />

						{/* Mock Trend Line */}
						<path
							d="M 14 60 Q 29 45 44 55 T 74 40 T 89 20"
							fill="none"
							stroke="var(--primary)"
							strokeWidth="2.5"
							strokeDasharray="4 4"
							vectorEffect="non-scaling-stroke"
						/>
						{/* Mock Dots */}
						<circle cx="14" cy="60" r="1.4" fill="var(--primary)" />
						<circle cx="29" cy="45" r="1.4" fill="var(--primary)" />
						<circle cx="44" cy="55" r="1.4" fill="var(--primary)" />
						<circle cx="59" cy="30" r="1.4" fill="var(--primary)" />
						<circle cx="74" cy="40" r="1.4" fill="var(--primary)" />
						<circle cx="89" cy="20" r="1.4" fill="var(--primary)" />
					</svg>

					{/* Content Call-To-Action */}
					<div className="relative z-10 flex flex-col items-center justify-center p-6 text-center select-none">
						<div className="icon-skeuo-raised mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200/80 text-slate-400/90 shadow-[inset_0_1px_0_#ffffff,0_2px_6px_rgba(0,0,0,0.03)]">
							<TrendingUp className="h-5 w-5" />
						</div>
						<h4 className="mb-1 text-sm font-normal text-slate-700">No Academic Data Yet</h4>
						<p className="max-w-[260px] text-xs leading-relaxed font-normal text-slate-400">
							Add your first semester grades to activate performance tracking & GPA trend analysis.
						</p>
					</div>
				</div>
			)}
		</div>
	);
}
