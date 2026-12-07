"use client";

import { ChevronDown } from "lucide-react";
import { createContext, useContext, useState } from "react";

interface AccordionContextValue {
	openSlug: string | null;
	toggle: (slug: string) => void;
}

const AccordionContext = createContext<AccordionContextValue | null>(null);

export function UniversityAccordionGroup({
	defaultOpenSlug = "gcuf_arts",
	children,
}: {
	defaultOpenSlug?: string | null;
	children: React.ReactNode;
}) {
	const [openSlug, setOpenSlug] = useState<string | null>(defaultOpenSlug);

	const toggle = (slug: string) => {
		setOpenSlug((prev) => (prev === slug ? null : slug));
	};

	return (
		<AccordionContext.Provider value={{ openSlug, toggle }}>
			<div className="space-y-4 border-t border-slate-100 pt-8">{children}</div>
		</AccordionContext.Provider>
	);
}

export function UniversityAccordionItem({
	slug,
	index,
	header,
	children,
}: {
	slug: string;
	index: number;
	header: React.ReactNode;
	children: React.ReactNode;
}) {
	const context = useContext(AccordionContext);
	const isOpen = context ? context.openSlug === slug : false;

	const handleToggle = () => {
		context?.toggle(slug);
	};

	return (
		<article
			data-open={isOpen ? "true" : "false"}
			className="t-acc t-stagger-item card-skeuo mb-3 overflow-hidden rounded-[12px]"
			style={{ animationDelay: `${index * 40}ms` }}
		>
			<div
				onClick={handleToggle}
				onKeyDown={(e) => {
					if (e.key === "Enter" || e.key === " ") {
						if (e.key === " ") e.preventDefault();
						handleToggle();
					}
				}}
				role="button"
				tabIndex={0}
				aria-expanded={isOpen}
				className="flex cursor-pointer items-center justify-between rounded-t-[12px] p-4 select-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:outline-none sm:p-5"
			>
				{header}
				<ChevronDown className="t-acc-chevron h-4.5 w-4.5 text-gray-400" />
			</div>

			<div className="t-acc-panel overflow-hidden">
				<div className="t-acc-panel-inner">{children}</div>
			</div>
		</article>
	);
}
