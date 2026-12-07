import { getUniversityGradingEngine } from "@/lib/grading";
import type { Semester, Subject, SubjectInput, UniversitySlug } from "@/types/grading";

export type RawSubjectRow = Omit<SubjectInput, "total_marks"> & {
	total_marks: number | null | undefined;
};

export type RawSemesterRow = {
	id: string;
	name: string;
	semester_number: number;
	year: number;
	subjects: RawSubjectRow[] | null;
};

export function normalizeAndGradeSemesters(
	rawSemesters: RawSemesterRow[],
	university: UniversitySlug,
): Semester[] {
	const engine = getUniversityGradingEngine(university);

	return rawSemesters.map((semester): Semester => {
		const rawSubjects: SubjectInput[] = (semester.subjects || []).map((subject) => ({
			...subject,
			total_marks: subject.total_marks ?? undefined,
		}));

		const subjectsWithGrades: Subject[] = rawSubjects.map((subject): Subject => ({
			...subject,
			grade_point: engine.calculateGradePoint(
				subject.obtained_marks,
				subject.credit_hours,
				subject.total_marks,
			),
			letter_grade: String(
				engine.getLetterGrade(subject.obtained_marks, subject.credit_hours, subject.total_marks),
			),
		}));

		const sgpa = engine.calculateSGPA(subjectsWithGrades);
		const totalCreditHours = subjectsWithGrades.reduce((sum, s) => sum + s.credit_hours, 0);

		return {
			id: semester.id,
			name: semester.name,
			semester_number: semester.semester_number,
			year: semester.year,
			sgpa,
			total_credit_hours: totalCreditHours,
			subjects: subjectsWithGrades,
		};
	});
}
