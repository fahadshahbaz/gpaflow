import { cn } from "@/lib/utils";

function Skeleton({ className }: { className?: string }) {
	return <div className={cn("rounded-[10px] bg-slate-200/60", className)} />;
}

export function SemestersSkeletonContent() {
	return (
		<div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
			{/* Page Header Skeleton */}
			<div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end">
				<div className="space-y-2">
					<Skeleton className="h-9 w-36" />
					<Skeleton className="h-4 w-64 max-w-full" />
				</div>
				<Skeleton className="h-9 w-32" />
			</div>

			{/* Semester Cards Skeleton */}
			<div className="space-y-3">
				<Skeleton className="h-16 w-full rounded-[12px]" />
				<Skeleton className="h-16 w-full rounded-[12px]" />
				<Skeleton className="h-16 w-full rounded-[12px]" />
			</div>
		</div>
	);
}
