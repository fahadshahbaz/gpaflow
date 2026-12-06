"use server";

import { updateTag } from "next/cache";
import { getUniversityGradingEngine, resolveUniversitySlug } from "@/lib/grading";
import { getUserDataCacheTag } from "@/lib/supabase/cache-tags";
import { createClient } from "@/lib/supabase/server";
import { subjectSchema } from "@/lib/validations/subject";
import { getClaims } from "./auth";

async function requireAuthClaims() {
	const claims = await getClaims();
	if (!claims?.sub) throw new Error("Unauthorized");
	return claims;
}

export async function createSemester(name: string) {
	const claims = await requireAuthClaims();
	const trimmedName = name.trim();
	if (!trimmedName) {
		throw new Error("Semester name is required");
	}

	const supabase = await createClient();
	const { error } = await supabase.rpc("create_semester_next", {
		p_name: trimmedName,
		p_year: new Date().getFullYear(),
	});

	if (error) throw error;

	updateTag(getUserDataCacheTag(claims.sub));
}

export async function deleteSemester(id: string) {
	const claims = await requireAuthClaims();

	const supabase = await createClient();
	const { error } = await supabase
		.from("semesters")
		.delete()
		.eq("id", id)
		.eq("user_id", claims.sub);

	if (error) throw error;

	updateTag(getUserDataCacheTag(claims.sub));
}

export async function updateSemester(id: string, name: string) {
	const claims = await requireAuthClaims();
	const trimmedName = name.trim();
	if (!trimmedName) {
		throw new Error("Semester name is required");
	}

	const supabase = await createClient();
	const { error } = await supabase
		.from("semesters")
		.update({ name: trimmedName })
		.eq("id", id)
		.eq("user_id", claims.sub);

	if (error) throw error;

	updateTag(getUserDataCacheTag(claims.sub));
}

export type SubjectInput = {
	name: string;
	obtained_marks: number;
	total_marks?: number;
	credit_hours: number;
};

export async function createSubject(semesterId: string, data: SubjectInput) {
	const claims = await requireAuthClaims();

	const result = subjectSchema.safeParse(data);
	if (!result.success) {
		throw new Error(result.error.issues[0].message);
	}

	const supabase = await createClient();
	const university = resolveUniversitySlug(claims.user_metadata?.university);
	const engine = getUniversityGradingEngine(university);

	const { error } = await supabase.from("subjects").insert({
		semester_id: semesterId,
		name: result.data.name,
		obtained_marks: result.data.obtained_marks,
		total_marks: result.data.total_marks,
		credit_hours: result.data.credit_hours,
		grade_point: engine.calculateGradePoint(
			result.data.obtained_marks,
			result.data.credit_hours,
			result.data.total_marks,
		),
		letter_grade: String(
			engine.getLetterGrade(
				result.data.obtained_marks,
				result.data.credit_hours,
				result.data.total_marks,
			),
		),
	});

	if (error) {
		console.error("Create subject error:", JSON.stringify(error, null, 2));
		throw new Error(error.message || "Failed to create subject");
	}

	updateTag(getUserDataCacheTag(claims.sub));
}

export async function updateSubject(
	subjectId: string,
	semesterId: string,
	data: Partial<SubjectInput>,
) {
	const claims = await requireAuthClaims();
	const supabase = await createClient();

	const updateData: Record<string, string | number | undefined> = {};
	if (data.name !== undefined) updateData.name = data.name;
	if (data.obtained_marks !== undefined) updateData.obtained_marks = data.obtained_marks;
	if (data.total_marks !== undefined) updateData.total_marks = data.total_marks;
	if (data.credit_hours !== undefined) updateData.credit_hours = data.credit_hours;

	const hasGradeField =
		data.obtained_marks !== undefined ||
		data.credit_hours !== undefined ||
		data.total_marks !== undefined;

	if (hasGradeField) {
		const university = resolveUniversitySlug(claims.user_metadata?.university);
		const engine = getUniversityGradingEngine(university);
		const hasAllInputs =
			data.obtained_marks !== undefined &&
			data.credit_hours !== undefined &&
			(university === "numl" || data.total_marks !== undefined);

		let finalObtainedMarks: number;
		let finalCreditHours: number;
		let finalTotalMarks: number | undefined;

		if (hasAllInputs) {
			finalObtainedMarks = data.obtained_marks!;
			finalCreditHours = data.credit_hours!;
			finalTotalMarks = data.total_marks;
		} else {
			const { data: existingSubject, error: fetchError } = await supabase
				.from("subjects")
				.select("obtained_marks, credit_hours, total_marks")
				.eq("id", subjectId)
				.eq("semester_id", semesterId)
				.single();

			if (fetchError || !existingSubject) {
				throw new Error("Subject not found");
			}

			finalObtainedMarks =
				data.obtained_marks !== undefined ? data.obtained_marks : existingSubject.obtained_marks;
			finalCreditHours =
				data.credit_hours !== undefined ? data.credit_hours : existingSubject.credit_hours;
			finalTotalMarks =
				data.total_marks !== undefined
					? data.total_marks
					: (existingSubject.total_marks ?? undefined);
		}

		updateData.grade_point = engine.calculateGradePoint(
			finalObtainedMarks,
			finalCreditHours,
			finalTotalMarks,
		);
		updateData.letter_grade = String(
			engine.getLetterGrade(finalObtainedMarks, finalCreditHours, finalTotalMarks),
		);
	}

	const { error } = await supabase
		.from("subjects")
		.update(updateData)
		.eq("id", subjectId)
		.eq("semester_id", semesterId);

	if (error) throw error;

	updateTag(getUserDataCacheTag(claims.sub));
}

export async function deleteSubject(subjectId: string, semesterId: string) {
	const claims = await requireAuthClaims();
	const supabase = await createClient();

	const { error } = await supabase
		.from("subjects")
		.delete()
		.eq("id", subjectId)
		.eq("semester_id", semesterId);

	if (error) throw error;

	updateTag(getUserDataCacheTag(claims.sub));
}
