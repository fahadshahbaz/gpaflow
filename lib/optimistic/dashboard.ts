import { getUniversityGradingEngine } from "@/lib/grading";
import type { Semester, Subject, UniversitySlug } from "@/types/grading";

export type OptimisticSubjectPayload = {
	name: string;
	obtained_marks: number;
	total_marks?: number;
	credit_hours: number;
};

export type SemesterOptimisticAction =
	| { type: "add-semester"; tempId: string; name: string; year: number }
	| { type: "edit-semester"; semesterId: string; name: string }
	| { type: "delete-semester"; semesterId: string }
	| {
			type: "add-subject";
			semesterId: string;
			tempId: string;
			university: UniversitySlug;
			subject: OptimisticSubjectPayload;
	  }
	| {
			type: "edit-subject";
			semesterId: string;
			subjectId: string;
			university: UniversitySlug;
			subject: OptimisticSubjectPayload;
	  }
	| {
			type: "delete-subject";
			semesterId: string;
			subjectId: string;
			university: UniversitySlug;
	  };

function buildOptimisticSubject(
	id: string,
	subject: OptimisticSubjectPayload,
	university: UniversitySlug,
): Subject {
	const engine = getUniversityGradingEngine(university);
	return {
		id,
		name: subject.name,
		obtained_marks: subject.obtained_marks,
		total_marks: subject.total_marks,
		credit_hours: subject.credit_hours,
		grade_point: engine.calculateGradePoint(
			subject.obtained_marks,
			subject.credit_hours,
			subject.total_marks,
		),
		letter_grade: String(
			engine.getLetterGrade(subject.obtained_marks, subject.credit_hours, subject.total_marks),
		),
	};
}

function recalculateSemester(
	semester: Semester,
	subjects: Subject[],
	university: UniversitySlug,
): Semester {
	const engine = getUniversityGradingEngine(university);
	const totalCreditHours = subjects.reduce((sum, s) => sum + s.credit_hours, 0);
	const sgpa = engine.calculateSGPA(subjects);

	return {
		...semester,
		subjects,
		sgpa,
		total_credit_hours: totalCreditHours,
	};
}

export function applySemesterOptimisticAction(
	semesters: Semester[],
	action: SemesterOptimisticAction,
): Semester[] {
	switch (action.type) {
		case "add-semester": {
			const maxNumber = semesters.reduce(
				(max, semester) => Math.max(max, semester.semester_number),
				0,
			);
			const nextSemester: Semester = {
				id: action.tempId,
				name: action.name.trim(),
				semester_number: maxNumber + 1,
				year: action.year,
				sgpa: 0,
				total_credit_hours: 0,
				subjects: [],
			};
			return [...semesters, nextSemester];
		}

		case "edit-semester": {
			const trimmedName = action.name.trim();
			return semesters.map((semester) =>
				semester.id === action.semesterId ? { ...semester, name: trimmedName } : semester,
			);
		}

		case "delete-semester":
			return semesters.filter((semester) => semester.id !== action.semesterId);

		case "add-subject": {
			const createdSubject = buildOptimisticSubject(
				action.tempId,
				action.subject,
				action.university,
			);
			return semesters.map((semester) => {
				if (semester.id !== action.semesterId) return semester;
				return recalculateSemester(
					semester,
					[...semester.subjects, createdSubject],
					action.university,
				);
			});
		}

		case "edit-subject": {
			const updatedSubject = buildOptimisticSubject(
				action.subjectId,
				action.subject,
				action.university,
			);
			return semesters.map((semester) => {
				if (semester.id !== action.semesterId) return semester;
				const nextSubjects = semester.subjects.map((subject) =>
					subject.id === action.subjectId ? updatedSubject : subject,
				);
				return recalculateSemester(semester, nextSubjects, action.university);
			});
		}

		case "delete-subject":
			return semesters.map((semester) => {
				if (semester.id !== action.semesterId) return semester;
				const nextSubjects = semester.subjects.filter((subject) => subject.id !== action.subjectId);
				return recalculateSemester(semester, nextSubjects, action.university);
			});
	}
}

export function parseTargetGpaInput(rawValue: string): number | null {
	const trimmed = rawValue.trim();
	if (!/^\d+(\.\d+)?$/.test(trimmed)) {
		return null;
	}
	const parsed = Number(trimmed);
	if (!Number.isFinite(parsed) || parsed < 0 || parsed > 4) {
		return null;
	}
	return parsed;
}

export function computeTargetGpaProgress(cgpa: number, targetGpa: number) {
	const isTargetMet = cgpa >= targetGpa;
	const percentageToTarget = targetGpa > 0 ? Math.min((cgpa / targetGpa) * 100, 100) : 0;
	const pointsNeeded = Math.max(0, targetGpa - cgpa);
	return {
		isTargetMet,
		percentageToTarget,
		pointsNeeded,
	};
}

export async function runOptimisticAction<T extends { error?: string }>(options: {
	applyOptimistic: () => void;
	mutate: () => Promise<T>;
	fallbackError: string;
	onError: (message: string) => void;
	onSuccess?: () => void;
}): Promise<boolean> {
	options.applyOptimistic();
	try {
		const result = await options.mutate();
		if (result?.error) {
			options.onError(result.error);
			return false;
		}
		options.onSuccess?.();
		return true;
	} catch (err: unknown) {
		options.onError(err instanceof Error && err.message ? err.message : options.fallbackError);
		return false;
	}
}
