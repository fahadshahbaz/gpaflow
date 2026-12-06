"use server";

import { updateTag } from "next/cache";
import { getUniversityGradingEngine, resolveUniversitySlug } from "@/lib/grading";
import { getUserDataCacheTag } from "@/lib/supabase/cache-tags";
import { createClient } from "@/lib/supabase/server";
import { subjectSchema, subjectUpdateSchema } from "@/lib/validations/subject";
import { getClaims } from "./auth";

export type MutationResult = {
	error?: string;
};

async function requireAuthClaims() {
	const claims = await getClaims();
	if (!claims?.sub) return null;
	return claims;
}

function getErrorMessage(err: unknown, fallback: string): string {
	if (err && typeof err === "object" && "message" in err && typeof err.message === "string") {
		return err.message || fallback;
	}
	return fallback;
}

export async function createSemester(name: string): Promise<MutationResult> {
	const claims = await requireAuthClaims();
	if (!claims) return { error: "Unauthorized" };

	const trimmedName = name.trim();
	if (!trimmedName) {
		return { error: "Semester name is required" };
	}
	if (trimmedName.length > 100) {
		return { error: "Semester name is too long" };
	}

	const supabase = await createClient();
	const { error } = await supabase.rpc("create_semester_next", {
		p_name: trimmedName,
		p_year: new Date().getFullYear(),
	});

	if (error) {
		return { error: getErrorMessage(error, "Failed to create semester") };
	}

	updateTag(getUserDataCacheTag(claims.sub));
	return {};
}

export async function deleteSemester(id: string): Promise<MutationResult> {
	const claims = await requireAuthClaims();
	if (!claims) return { error: "Unauthorized" };

	const supabase = await createClient();
	const { data, error } = await supabase
		.from("semesters")
		.delete()
		.eq("id", id)
		.eq("user_id", claims.sub)
		.select("id")
		.maybeSingle();

	if (error) {
		return { error: getErrorMessage(error, "Failed to delete semester") };
	}
	if (!data) {
		return { error: "Semester not found" };
	}

	updateTag(getUserDataCacheTag(claims.sub));
	return {};
}

export async function updateSemester(id: string, name: string): Promise<MutationResult> {
	const claims = await requireAuthClaims();
	if (!claims) return { error: "Unauthorized" };

	const trimmedName = name.trim();
	if (!trimmedName) {
		return { error: "Semester name is required" };
	}
	if (trimmedName.length > 100) {
		return { error: "Semester name is too long" };
	}

	const supabase = await createClient();
	const { data, error } = await supabase
		.from("semesters")
		.update({ name: trimmedName })
		.eq("id", id)
		.eq("user_id", claims.sub)
		.select("id")
		.maybeSingle();

	if (error) {
		return { error: getErrorMessage(error, "Failed to update semester") };
	}
	if (!data) {
		return { error: "Semester not found" };
	}

	updateTag(getUserDataCacheTag(claims.sub));
	return {};
}

export type SubjectInput = {
	name: string;
	obtained_marks: number;
	total_marks?: number;
	credit_hours: number;
};

export async function createSubject(
	semesterId: string,
	data: SubjectInput,
): Promise<MutationResult> {
	const claims = await requireAuthClaims();
	if (!claims) return { error: "Unauthorized" };

	const result = subjectSchema.safeParse(data);
	if (!result.success) {
		return { error: result.error.issues[0].message };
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
		return { error: getErrorMessage(error, "Failed to create subject") };
	}

	updateTag(getUserDataCacheTag(claims.sub));
	return {};
}

export async function updateSubject(
	subjectId: string,
	semesterId: string,
	data: Partial<SubjectInput>,
): Promise<MutationResult> {
	const claims = await requireAuthClaims();
	if (!claims) return { error: "Unauthorized" };

	const parsed = subjectUpdateSchema.safeParse(data);
	if (!parsed.success) {
		return { error: parsed.error.issues[0].message };
	}

	const validData = parsed.data;
	const supabase = await createClient();

	const updateData: Record<string, string | number | undefined> = {};
	if (validData.name !== undefined) updateData.name = validData.name;
	if (validData.obtained_marks !== undefined) updateData.obtained_marks = validData.obtained_marks;
	if (validData.total_marks !== undefined) updateData.total_marks = validData.total_marks;
	if (validData.credit_hours !== undefined) updateData.credit_hours = validData.credit_hours;

	const hasGradeField =
		validData.obtained_marks !== undefined ||
		validData.credit_hours !== undefined ||
		validData.total_marks !== undefined;

	if (hasGradeField) {
		const university = resolveUniversitySlug(claims.user_metadata?.university);
		const engine = getUniversityGradingEngine(university);
		const hasAllInputs =
			validData.obtained_marks !== undefined &&
			validData.credit_hours !== undefined &&
			(university === "numl" || validData.total_marks !== undefined);

		let finalObtainedMarks: number;
		let finalCreditHours: number;
		let finalTotalMarks: number | undefined;

		if (hasAllInputs) {
			finalObtainedMarks = validData.obtained_marks!;
			finalCreditHours = validData.credit_hours!;
			finalTotalMarks = validData.total_marks;
		} else {
			const { data: existingSubject, error: fetchError } = await supabase
				.from("subjects")
				.select("obtained_marks, credit_hours, total_marks")
				.eq("id", subjectId)
				.eq("semester_id", semesterId)
				.single();

			if (fetchError || !existingSubject) {
				return { error: "Subject not found" };
			}

			finalObtainedMarks =
				validData.obtained_marks !== undefined
					? validData.obtained_marks
					: existingSubject.obtained_marks;
			finalCreditHours =
				validData.credit_hours !== undefined
					? validData.credit_hours
					: existingSubject.credit_hours;
			finalTotalMarks =
				validData.total_marks !== undefined
					? validData.total_marks
					: (existingSubject.total_marks ?? undefined);
		}

		if (finalObtainedMarks > (finalTotalMarks ?? 100)) {
			return { error: "Obtained marks cannot exceed total marks" };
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

	const { data: updatedRow, error } = await supabase
		.from("subjects")
		.update(updateData)
		.eq("id", subjectId)
		.eq("semester_id", semesterId)
		.select("id")
		.maybeSingle();

	if (error) {
		return { error: getErrorMessage(error, "Failed to update subject") };
	}
	if (!updatedRow) {
		return { error: "Subject not found" };
	}

	updateTag(getUserDataCacheTag(claims.sub));
	return {};
}

export async function deleteSubject(
	subjectId: string,
	semesterId: string,
): Promise<MutationResult> {
	const claims = await requireAuthClaims();
	if (!claims) return { error: "Unauthorized" };

	const supabase = await createClient();
	const { data, error } = await supabase
		.from("subjects")
		.delete()
		.eq("id", subjectId)
		.eq("semester_id", semesterId)
		.select("id")
		.maybeSingle();

	if (error) {
		return { error: getErrorMessage(error, "Failed to delete subject") };
	}
	if (!data) {
		return { error: "Subject not found" };
	}

	updateTag(getUserDataCacheTag(claims.sub));
	return {};
}
