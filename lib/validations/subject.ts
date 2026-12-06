import { z } from "zod";

const subjectFields = {
	name: z.string().trim().min(1, "Subject name is required").max(100, "Subject name is too long"),
	obtained_marks: z
		.number()
		.finite("Marks must be a valid number")
		.min(0, "Marks cannot be negative"),
	total_marks: z
		.number()
		.finite("Total marks must be a valid number")
		.positive("Total marks must be greater than 0")
		.max(1000, "Total marks cannot exceed 1000")
		.optional(),
	credit_hours: z
		.number()
		.int("Credit hours must be a whole number")
		.min(1, "Credit hours must be at least 1")
		.max(6, "Credit hours cannot exceed 6"),
};

export const subjectSchema = z
	.object(subjectFields)
	.refine((data) => data.obtained_marks <= (data.total_marks ?? 100), {
		message: "Obtained marks cannot exceed total marks",
		path: ["obtained_marks"],
	});

export const subjectUpdateSchema = z
	.object({
		name: subjectFields.name.optional(),
		obtained_marks: subjectFields.obtained_marks.optional(),
		total_marks: subjectFields.total_marks,
		credit_hours: subjectFields.credit_hours.optional(),
	})
	.refine((data) => Object.values(data).some((value) => value !== undefined), {
		message: "At least one field must be provided",
	});

export type SubjectFormData = z.infer<typeof subjectSchema>;
