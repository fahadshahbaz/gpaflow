"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { UniversitySlug } from "@/types/grading";
import { AcademicTab } from "./settings/academic-tab";
import { GeneralTab } from "./settings/general-tab";
import { GradingGuideTab } from "./settings/grading-guide-tab";
import type { SettingsFormProps, SettingsTabId } from "./settings/shared";

const SETTINGS_TABS: Array<{
	id: SettingsTabId;
	label: string;
}> = [
	{ id: "general", label: "General" },
	{ id: "academic", label: "Academic" },
	{ id: "grading", label: "Grading Guide" },
];

export function SettingsForm({
	initialName,
	initialEmail,
	initialUniversity = "numl",
	initialTargetGpa = 3.5,
}: SettingsFormProps) {
	const [activeTab, setActiveTab] = useState<SettingsTabId>("general");
	const [activeUniversity, setActiveUniversity] = useState<UniversitySlug>(initialUniversity);
	const [targetGpa, setTargetGpa] = useState<number>(initialTargetGpa);

	const tablistRef = useRef<HTMLElement>(null);
	const [canScrollLeft, setCanScrollLeft] = useState(false);
	const [canScrollRight, setCanScrollRight] = useState(false);

	const updateScrollArrows = useCallback(() => {
		const el = tablistRef.current;
		if (!el) return;
		const maxScrollLeft = el.scrollWidth - el.clientWidth;
		setCanScrollLeft(el.scrollLeft > 2);
		setCanScrollRight(maxScrollLeft - el.scrollLeft > 2);
	}, []);

	useEffect(() => {
		const el = tablistRef.current;
		if (!el) return;

		updateScrollArrows();

		const observer = new ResizeObserver(() => {
			updateScrollArrows();
		});
		observer.observe(el);

		return () => {
			observer.disconnect();
		};
	}, [updateScrollArrows]);

	function scrollTabsBy(delta: number) {
		tablistRef.current?.scrollBy({ left: delta, behavior: "smooth" });
	}

	function handleTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
		let nextIndex: number | null = null;
		if (e.key === "ArrowRight") {
			nextIndex = (currentIndex + 1) % SETTINGS_TABS.length;
		} else if (e.key === "ArrowLeft") {
			nextIndex = (currentIndex - 1 + SETTINGS_TABS.length) % SETTINGS_TABS.length;
		} else if (e.key === "Home") {
			nextIndex = 0;
		} else if (e.key === "End") {
			nextIndex = SETTINGS_TABS.length - 1;
		}

		if (nextIndex !== null) {
			e.preventDefault();
			const nextTab = SETTINGS_TABS[nextIndex];
			setActiveTab(nextTab.id);
			const nextEl = document.getElementById(`settings-tab-${nextTab.id}`);
			nextEl?.focus();
			nextEl?.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
		}
	}

	return (
		<div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
			{/* Page Title */}
			<h1 className="text-3xl font-light text-slate-800">
				<span className="font-medium">Settings</span>
			</h1>

			{/* Horizontal Pill Tabs (arrow controls appear only on overflow) */}
			<div className="relative mt-5 mb-8">
				{canScrollLeft && (
					<div className="from-background via-background/95 pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r to-transparent pr-4">
						<button
							type="button"
							onClick={() => scrollTabsBy(-140)}
							aria-label="Scroll tabs left"
							className="pointer-events-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] border border-slate-200/80 bg-white text-slate-600 shadow-xs transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:outline-none"
						>
							<ChevronLeft className="h-4 w-4" />
						</button>
					</div>
				)}

				<nav
					ref={tablistRef}
					role="tablist"
					aria-label="Settings sections"
					onScroll={updateScrollArrows}
					className="flex [scrollbar-width:none] gap-1.5 overflow-x-auto py-0.5 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
				>
					{SETTINGS_TABS.map((tab, index) => {
						const isActive = activeTab === tab.id;
						return (
							<button
								key={tab.id}
								id={`settings-tab-${tab.id}`}
								type="button"
								role="tab"
								aria-selected={isActive}
								aria-controls={`settings-panel-${tab.id}`}
								tabIndex={isActive ? 0 : -1}
								onClick={(e) => {
									setActiveTab(tab.id);
									e.currentTarget.scrollIntoView({
										behavior: "smooth",
										inline: "nearest",
										block: "nearest",
									});
								}}
								onKeyDown={(e) => handleTabKeyDown(e, index)}
								className={cn(
									"shrink-0 cursor-pointer rounded-[8px] px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:outline-none",
									isActive
										? "bg-slate-200/75 text-slate-900"
										: "text-slate-500 hover:bg-slate-100 hover:text-slate-800",
								)}
							>
								{tab.label}
							</button>
						);
					})}
				</nav>

				{canScrollRight && (
					<div className="from-background via-background/95 pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l to-transparent pl-4">
						<button
							type="button"
							onClick={() => scrollTabsBy(140)}
							aria-label="Scroll tabs right"
							className="pointer-events-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] border border-slate-200/80 bg-white text-slate-600 shadow-xs transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:outline-none"
						>
							<ChevronRight className="h-4 w-4" />
						</button>
					</div>
				)}
			</div>

			{/* Single-Column Active Panel */}
			<div
				id={`settings-panel-${activeTab}`}
				role="tabpanel"
				aria-labelledby={`settings-tab-${activeTab}`}
			>
				{activeTab === "general" && (
					<GeneralTab initialName={initialName} initialEmail={initialEmail} />
				)}
				{activeTab === "academic" && (
					<AcademicTab
						initialUniversity={activeUniversity}
						initialTargetGpa={targetGpa}
						onAcademicUpdated={(next) => {
							if (next.university) setActiveUniversity(next.university);
							if (next.targetGpa !== undefined) setTargetGpa(next.targetGpa);
						}}
					/>
				)}
				{activeTab === "grading" && <GradingGuideTab activeUniversity={activeUniversity} />}
			</div>
		</div>
	);
}
