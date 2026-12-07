"use client";

import { Eye, EyeOff, Loader2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { GoogleIcon } from "@/components/ui/google-icon";
import { type AuthState, signInWithGoogle, signUp } from "@/lib/supabase/auth";

const initialState: AuthState = {};

export default function SignupPage() {
	const [state, formAction, pending] = useActionState(signUp, initialState);
	const [showPassword, setShowPassword] = useState(false);

	return (
		<div className="space-y-5">
			{/* Welcome Headers */}
			<div className="space-y-1">
				<h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
					Create Account
				</h1>
				<p className="text-sm text-gray-500">
					Enter your details below to create your academic profile.
				</p>
			</div>

			{state.error && (
				<div className="animate-in fade-in slide-in-from-top-1 rounded-[10px] border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-700 duration-200">
					{state.error}
				</div>
			)}

			{state.success && (
				<div className="animate-in fade-in slide-in-from-top-1 rounded-[10px] border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-700 duration-200">
					{state.success}
				</div>
			)}

			{/* Main Form */}
			<form action={formAction} className="space-y-4">
				{/* Name Input */}
				<div className="space-y-1.5">
					<label
						htmlFor="name"
						className="block text-xs font-semibold tracking-wider text-gray-400 uppercase"
					>
						Full Name
					</label>
					<input
						id="name"
						name="name"
						type="text"
						required
						defaultValue=""
						className="block h-10 w-full rounded-[10px] border border-slate-200/90 bg-white px-3.5 text-sm text-gray-900 transition-colors duration-150 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
						placeholder="Fahad Shahbaz"
					/>
					{state.fieldErrors?.name && (
						<p className="text-xs font-medium text-rose-500">{state.fieldErrors.name[0]}</p>
					)}
				</div>

				{/* Email Input */}
				<div className="space-y-1.5">
					<label
						htmlFor="email"
						className="block text-xs font-semibold tracking-wider text-gray-400 uppercase"
					>
						Email
					</label>
					<input
						id="email"
						name="email"
						type="email"
						required
						defaultValue=""
						className="block h-10 w-full rounded-[10px] border border-slate-200/90 bg-white px-3.5 text-sm text-gray-900 transition-colors duration-150 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
						placeholder="fahad@example.com"
					/>
					{state.fieldErrors?.email && (
						<p className="text-xs font-medium text-rose-500">{state.fieldErrors.email[0]}</p>
					)}
				</div>

				{/* Password Input */}
				<div className="space-y-1.5">
					<label
						htmlFor="password"
						className="block text-xs font-semibold tracking-wider text-gray-400 uppercase"
					>
						Password
					</label>
					<div className="relative">
						<input
							id="password"
							name="password"
							type={showPassword ? "text" : "password"}
							required
							className="block h-10 w-full rounded-[10px] border border-slate-200/90 bg-white pr-11 pl-3.5 text-sm text-gray-900 transition-colors duration-150 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
							placeholder="Create a password"
						/>
						<button
							type="button"
							onClick={() => setShowPassword(!showPassword)}
							className="hover:text-gray-650 absolute inset-y-0 right-0 flex items-center pr-3.5 text-gray-400 transition"
						>
							{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
						</button>
					</div>
					{state.fieldErrors?.password && (
						<p className="text-xs font-medium text-rose-500">{state.fieldErrors.password[0]}</p>
					)}
				</div>

				{/* Agree to terms visual checkbox */}
				<div className="flex items-start gap-2 pt-1 text-xs text-gray-500">
					<input
						type="checkbox"
						required
						id="terms"
						className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500/20 focus:ring-offset-0"
					/>
					<label htmlFor="terms" className="cursor-pointer leading-relaxed font-medium">
						I agree to the{" "}
						<Link
							href="/terms"
							className="hover:text-blue-750 font-bold text-blue-600 transition hover:underline"
						>
							Terms of Service
						</Link>{" "}
						and{" "}
						<Link
							href="/privacy"
							className="hover:text-blue-750 font-bold text-blue-600 transition hover:underline"
						>
							Privacy Policy
						</Link>
						.
					</label>
				</div>

				{/* Submit Button */}
				<button
					type="submit"
					disabled={pending}
					className="btn-skeuo-primary flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
				>
					{pending ? (
						<>
							<Loader2 className="h-4 w-4 animate-spin" />
							Creating Account...
						</>
					) : (
						"Register"
					)}
				</button>
			</form>

			{/* Divider */}
			<div className="relative my-3">
				<div className="absolute inset-0 flex items-center">
					<div className="w-full border-t border-gray-100" />
				</div>
				<div className="relative flex justify-center text-xs font-medium text-gray-400 uppercase">
					<span className="bg-white px-3">Or Register With</span>
				</div>
			</div>

			{/* Social Providers - Google OAuth */}
			<form action={signInWithGoogle} className="w-full">
				<button
					type="submit"
					className="btn-skeuo-white flex h-10 w-full cursor-pointer items-center justify-center gap-2.5 rounded-[10px] px-4 text-xs font-bold text-slate-700"
				>
					<GoogleIcon />
					Continue with Google
				</button>
			</form>

			{/* Login Option */}
			<p className="pt-2 text-center text-xs text-gray-500">
				Already Have An Account?{" "}
				<Link
					href="/login"
					className="hover:text-blue-750 font-bold text-blue-600 transition hover:underline"
				>
					Log In Now.
				</Link>
			</p>
		</div>
	);
}
