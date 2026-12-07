"use client";

import { TrendingUp } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import type { Semester } from "@/types/grading";
import {
	buildGpaTrendPoints,
	getBarPresentation,
	getTooltipPlacement,
	reduceChartActiveIndex,
} from "./gpa-trend-chart-model";

const HATCH_TRACK_STYLE = {
	backgroundColor: "#f8fafc",
	backgroundImage:
		"repeating-linear-gradient(135deg, rgba(148, 163, 184, 0.16) 0px, rgba(148, 163, 184, 0.16) 1.5px, transparent 1.5px, transparent 6px)",
} as const;

interface GPATrendChartProps {
	semesters: Semester[];
	targetGpa?: number;
	defaultActiveIndex?: number | null;
}

export function GPATrendChart({ semesters, defaultActiveIndex = null }: GPATrendChartProps) {
	const [activeIndex, setActiveIndex] = useState<number | null>(defaultActiveIndex);
	const lastPointerTypeRef = useRef<string>("mouse");
	const isTouchFocusPendingRef = useRef(false);
	const tooltipId = useId();

	const chartData = useMemo(() => buildGpaTrendPoints(semesters), [semesters]);

	const hasData = chartData.length > 0;
	const resolvedActiveIndex =
		activeIndex !== null && activeIndex >= 0 && activeIndex < chartData.length ? activeIndex : null;
	const activePoint = resolvedActiveIndex !== null ? chartData[resolvedActiveIndex] : null;
	const tooltipPlacement = activePoint ? getTooltipPlacement(activePoint) : null;

	return (
		<div className="card-skeuo flex h-full flex-col justify-between rounded-[16px] p-5">
			{/* Header */}
			<div className="mb-2.5 flex items-start justify-between select-none">
				<div>
					<h3 className="text-lg font-semibold text-slate-800">GPA Progression</h3>
					<p className="text-sm font-normal text-slate-500">Semester-wise performance tracking</p>
				</div>
				<div className="icon-skeuo-raised flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] text-slate-400">
					<TrendingUp className="h-4.5 w-4.5" />
				</div>
			</div>

			{hasData ? (
				<div className="relative mt-8 flex flex-1 flex-col justify-between">
					<div className="relative h-[176px] w-full">
						{/* Floating Pill Tooltip anchored cleanly above slot track */}
						{activePoint && tooltipPlacement && (
							<div
								id={tooltipId}
								role="tooltip"
								className="animate-in fade-in pointer-events-none absolute inset-x-0 bottom-[calc(100%+6px)] z-20 duration-150 select-none"
							>
								<div
									className={`absolute bottom-0 flex items-center gap-2 rounded-[10px] border border-slate-200/90 bg-slate-50 px-3 py-1 text-[11px] font-medium whitespace-nowrap text-slate-700 shadow-[inset_0_1px_0_#ffffff,0_4px_12px_-2px_rgba(15,23,42,0.08)] ${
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
									<span className="font-semibold text-slate-800">{activePoint.semester}</span>
									<span className="h-3 w-[1px] bg-slate-200" />
									<span className="flex items-center gap-1">
										<span className="font-normal text-slate-500">SGPA:</span>
										<span className="font-semibold text-blue-600 tabular-nums">
											{activePoint.sgpa.toFixed(2)}
										</span>
									</span>
									<span className="h-3 w-[1px] bg-slate-200" />
									<span className="flex items-center gap-1">
										<span className="font-normal text-slate-500">CGPA:</span>
										<span className="font-semibold text-slate-800 tabular-nums">
											{activePoint.cgpa.toFixed(2)}
										</span>
									</span>
								</div>
							</div>
						)}

						{/* Slotted Diagonal-Hatch Semester Bars */}
						<div
							className="relative z-10 flex h-full w-full items-stretch gap-2 sm:gap-3.5"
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
								const isFeaturedFill =
									visual.isActive ||
									(resolvedActiveIndex === null && visual.isLatest && item.sgpa > 0);
								const showInlineScore = item.heightPct >= 26;

								return (
									<button
										key={item.name}
										type="button"
										className={`group relative flex h-full min-w-0 flex-1 cursor-pointer items-end overflow-hidden rounded-[12px] border border-slate-200/90 focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:ring-offset-1 focus-visible:outline-none ${
											chartData.length === 1 ? "max-w-[180px]" : ""
										}`}
										style={HATCH_TRACK_STYLE}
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
												setActiveIndex((prev) => reduceChartActiveIndex(prev, { type: "escape" }));
											}
										}}
									>
										{item.heightPct > 0 ? (
											<span
												className={`relative block w-full rounded-[10px] transition-[height,opacity,background-color] duration-300 ease-out ${
													isFeaturedFill
														? "bg-gradient-to-b from-blue-500 to-blue-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] ring-1 ring-blue-600/20 ring-inset"
														: visual.useFadedGradient
															? "bg-slate-200/95 text-slate-600 ring-1 ring-slate-300/50 ring-inset"
															: "bg-gradient-to-b from-blue-100 to-blue-200/90 text-blue-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] ring-1 ring-blue-300/45 ring-inset"
												}`}
												style={{
													height: `${item.heightPct}%`,
													opacity: isFeaturedFill || visual.isDimmed ? visual.opacity : 1,
												}}
											>
												{showInlineScore && (
													<span className="hidden px-2.5 pt-2 text-left text-xs font-semibold tracking-tight tabular-nums sm:block">
														{item.sgpa.toFixed(2)}
													</span>
												)}
											</span>
										) : (
											<span
												className="block h-2.5 w-full rounded-[8px] bg-slate-200/85 ring-1 ring-slate-300/45 ring-inset"
												style={{ opacity: visual.opacity }}
											/>
										)}
									</button>
								);
							})}
						</div>
					</div>

					{/* Bottom Labels showing S1-S8 cleanly */}
					<div className="mt-2.5 flex w-full gap-2 select-none sm:gap-3.5">
						{chartData.map((item, index) => {
							const visual = getBarPresentation(index, chartData.length, resolvedActiveIndex);
							const showFooterScoreOnDesktop = item.heightPct < 26;
							const isHighlightedLabel =
								visual.isActive ||
								(resolvedActiveIndex === null && visual.isLatest && item.sgpa > 0);

							return (
								<div
									key={item.name}
									className={`flex min-w-0 flex-1 flex-col items-center justify-center text-center transition-opacity duration-300 ${
										chartData.length === 1 ? "max-w-[180px]" : ""
									}`}
									style={{ opacity: visual.labelOpacity }}
								>
									<span
										className={`text-xs font-medium ${isHighlightedLabel ? "font-semibold text-blue-600" : "text-slate-500"}`}
									>
										{item.name}
									</span>
									<span
										className={`mt-0.5 text-[10px] font-medium tabular-nums ${
											showFooterScoreOnDesktop ? "block" : "sm:hidden"
										} ${isHighlightedLabel ? "text-blue-600" : "text-slate-400"}`}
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
				<div className="relative flex h-[254px] w-full flex-col items-center justify-center overflow-hidden rounded-[12px] border border-slate-100 bg-slate-50/20">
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
						<div className="icon-skeuo-raised mb-3 flex h-12 w-12 items-center justify-center rounded-[12px] text-slate-400">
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
