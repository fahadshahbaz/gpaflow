import { cn } from "@/lib/utils";

function Skeleton({ className }: { className?: string }) {
	return <div className={cn("rounded-[10px] bg-slate-200/60", className)} />;
}

export default function SettingsLoading() {
	return (
		<div className="t-skel" data-state="loading">
			<div className="t-skel-skeleton is-pulsing mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
				<Skeleton className="h-9 w-36" />

				{/* Tab Bar Skeleton */}
				<div className="mt-5 mb-8 flex gap-2">
					<Skeleton className="h-9 w-20 rounded-[8px]" />
					<Skeleton className="h-9 w-24 rounded-[8px]" />
					<Skeleton className="h-9 w-28 rounded-[8px]" />
				</div>

				{/* Section Header Skeleton */}
				<div className="space-y-2 border-b border-slate-200/80 pb-5">
					<Skeleton className="h-6 w-28" />
					<Skeleton className="h-4 w-72 max-w-full" />
				</div>

				{/* Single-Column Rows Skeleton */}
				<div className="divide-y divide-slate-200/70">
					<div className="flex flex-col gap-4 py-6 sm:flex-row sm:gap-8">
						<div className="space-y-2 sm:w-72 sm:shrink-0">
							<Skeleton className="h-4 w-28" />
							<Skeleton className="h-4 w-56" />
						</div>
						<div className="flex-1 sm:max-w-lg">
							<Skeleton className="h-10 w-full" />
						</div>
					</div>

					<div className="flex flex-col gap-4 py-6 sm:flex-row sm:gap-8">
						<div className="space-y-2 sm:w-72 sm:shrink-0">
							<Skeleton className="h-4 w-28" />
							<Skeleton className="h-4 w-60" />
						</div>
						<div className="flex-1 sm:max-w-lg">
							<Skeleton className="h-10 w-full" />
						</div>
					</div>

					<div className="flex flex-col gap-4 py-6 sm:flex-row sm:gap-8">
						<div className="space-y-2 sm:w-72 sm:shrink-0">
							<Skeleton className="h-4 w-36" />
							<Skeleton className="h-4 w-64" />
						</div>
						<div className="flex flex-1 items-center justify-between sm:max-w-lg">
							<Skeleton className="h-4 w-36" />
							<Skeleton className="h-6 w-11 rounded-full" />
						</div>
					</div>
				</div>

				<div className="flex justify-end border-t border-slate-200/80 pt-5">
					<Skeleton className="h-9 w-28" />
				</div>
			</div>
		</div>
	);
}
