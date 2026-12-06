import { Brain, Lightbulb } from "lucide-react";
import type { Semester } from "@/types/grading";

interface InsightCardProps {
	semesters: Semester[];
	cgpa: number;
}

const tips = [
	"Review notes within 24 hours to boost retention by 60%.",
	"Break study sessions into 25-min focused blocks.",
	"Teaching others helps you understand better.",
	"Sleep 7-8 hours before exams for peak performance.",
	"Start assignments early to reduce stress.",
	"Use active recall instead of passive re-reading.",
	"Exercise before studying to improve focus and memory.",
	"Study in different locations to strengthen recall.",
	"Write summaries in your own words after each lecture.",
	"Take short breaks every hour to avoid burnout.",
];

function selectDeterministicTip(semesters: Semester[], cgpa: number): string {
	const subjectCount = semesters.reduce((sum, semester) => sum + semester.subjects.length, 0);
	const hash = semesters.length * 7 + subjectCount * 3 + Math.round(cgpa * 100);
	return tips[Math.abs(hash) % tips.length];
}

function generateInsight(semesters: Semester[], cgpa: number) {
	const tip = selectDeterministicTip(semesters, cgpa);

	if (semesters.length === 0) {
		return {
			percentage: "0%",
			title: "Start Your Journey",
			description: "Add your first semester to begin tracking your academic progress.",
			gradient: "from-blue-400 via-blue-500 to-indigo-600",
			tip,
		};
	}

	if (semesters.length < 2) {
		return {
			percentage: `${((cgpa / 4) * 100).toFixed(0)}%`,
			title: "Great Start!",
			description: `You're at ${cgpa.toFixed(2)} CGPA. Keep adding semesters to track your progress.`,
			gradient: "from-blue-400 via-cyan-500 to-teal-500",
			tip,
		};
	}

	if (semesters.length >= 8) {
		return {
			percentage: "8/8",
			title: "Degree Complete",
			description: `Congratulations! You've completed your degree with a final CGPA of ${cgpa.toFixed(2)}.`,
			gradient: "from-blue-600 via-indigo-600 to-violet-700",
			tip: "Congratulations on your graduation and completing your academic journey!",
		};
	}

	// Compare last two semesters
	const lastSemester = semesters[semesters.length - 1];
	const prevSemester = semesters[semesters.length - 2];
	const improvement = lastSemester.sgpa - prevSemester.sgpa;
	const percentageChange =
		prevSemester.sgpa > 0 ? ((improvement / prevSemester.sgpa) * 100).toFixed(0) : "0";

	if (improvement > 0) {
		return {
			percentage: `+${percentageChange}%`,
			title: "GPA Improved!",
			description: `Your SGPA increased by ${improvement.toFixed(2)} compared to ${prevSemester.name}.`,
			gradient: "from-green-400 via-emerald-500 to-teal-500",
			tip,
		};
	} else if (improvement < 0) {
		return {
			percentage: `${percentageChange}%`,
			title: "Room for Growth",
			description: `Focus on improvement. Your SGPA dropped by ${Math.abs(improvement).toFixed(2)} from last semester.`,
			gradient: "from-orange-400 via-amber-500 to-yellow-500",
			tip,
		};
	} else {
		return {
			percentage: "Stable",
			title: "Consistent Performance",
			description: "You maintained your SGPA. Keep up the steady progress!",
			gradient: "from-blue-400 via-indigo-500 to-purple-500",
			tip,
		};
	}
}

export function InsightCard({ semesters, cgpa }: InsightCardProps) {
	const insight = generateInsight(semesters, cgpa);

	return (
		<div
			className={`relative overflow-hidden rounded-[32px] bg-gradient-to-br ${insight.gradient} flex h-full flex-col border border-white/15 p-6 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_1px_2px_rgba(0,0,0,0.05),0_8px_24px_rgba(0,0,0,0.02)]`}
		>
			{/* Content */}
			<div className="relative z-10 mb-4">
				<div className="mb-3 flex items-start justify-between">
					<div className="mt-1 flex items-center gap-2">
						<span className="text-xs font-normal tracking-wider uppercase opacity-85">
							Insights
						</span>
					</div>
					<div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/15 text-white transition-transform duration-300 hover:rotate-12">
						<Brain className="h-4.5 w-4.5" />
					</div>
				</div>

				<div className="mt-1 mb-2 flex items-baseline gap-2">
					<span className="text-4xl font-light tracking-tight">{insight.percentage}</span>
					<span className="text-base font-normal opacity-85">{insight.title}</span>
				</div>

				<p className="text-sm leading-relaxed font-normal opacity-85">{insight.description}</p>
			</div>

			{/* Quote or Tip */}
			<div className="relative z-10 mt-auto border-t border-white/15 pt-3">
				<div className="flex items-start gap-2">
					<Lightbulb className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 opacity-65" />
					<p className="text-xs leading-relaxed font-normal italic opacity-80">"{insight.tip}"</p>
				</div>
			</div>
		</div>
	);
}
