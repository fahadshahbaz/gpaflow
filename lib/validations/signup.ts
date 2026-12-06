import MailChecker from "mailchecker";
import { z } from "zod";
import { authSchema } from "./auth";

export const signUpSchema = authSchema.extend({
	email: authSchema.shape.email.refine((email) => MailChecker.isValid(email), {
		message: "Disposable emails are not allowed",
	}),
	name: z
		.string()
		.min(1, "Name is required")
		.min(2, "Name must be at least 2 characters")
		.max(50, "Name must be less than 50 characters"),
});

export type SignUpFormData = z.infer<typeof signUpSchema>;
