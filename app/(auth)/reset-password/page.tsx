"use client";

import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useActionState, useState } from "react";
import { type AuthState, resetPassword } from "@/lib/supabase/auth";

const initialState: AuthState = {};

export default function ResetPasswordPage() {
	const [state, formAction, pending] = useActionState(resetPassword, initialState);
	const [showPass, setShowPass] = useState(false);
	const [showConf, setShowConf] = useState(false);

	return (
		<div className="space-y-6">
			{/* Welcome Headers */}
			<div className="space-y-2">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900">Reset Password</h1>
				<p className="text-sm text-gray-500">Enter your new password details below.</p>
			</div>

			{state.error && (
				<div className="animate-in fade-in slide-in-from-top-1 rounded-[10px] border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-700 duration-200">
					{state.error}
				</div>
			)}

			{/* Main Form */}
			<form action={formAction} className="space-y-4">
				{/* New Password Input */}
				<div className="space-y-1.5">
					<label
						htmlFor="password"
						className="block text-xs font-semibold tracking-wider text-gray-400 uppercase"
					>
						New Password
					</label>
					<div className="relative">
						<input
							id="password"
							name="password"
							type={showPass ? "text" : "password"}
							required
							minLength={6}
							className="block h-10 w-full rounded-[10px] border border-slate-200/90 bg-white pr-11 pl-3.5 text-sm text-gray-900 transition-colors duration-150 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
							placeholder="Minimum 6 characters"
						/>
						<button
							type="button"
							onClick={() => setShowPass(!showPass)}
							className="hover:text-gray-650 absolute inset-y-0 right-0 flex items-center pr-3.5 text-gray-400 transition"
						>
							{showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
						</button>
					</div>
				</div>

				{/* Confirm Password Input */}
				<div className="space-y-1.5">
					<label
						htmlFor="confirmPassword"
						className="block text-xs font-semibold tracking-wider text-gray-400 uppercase"
					>
						Confirm Password
					</label>
					<div className="relative">
						<input
							id="confirmPassword"
							name="confirmPassword"
							type={showConf ? "text" : "password"}
							required
							minLength={6}
							className="block h-10 w-full rounded-[10px] border border-slate-200/90 bg-white pr-11 pl-3.5 text-sm text-gray-900 transition-colors duration-150 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
							placeholder="Re-enter new password"
						/>
						<button
							type="button"
							onClick={() => setShowConf(!showConf)}
							className="hover:text-gray-650 absolute inset-y-0 right-0 flex items-center pr-3.5 text-gray-400 transition"
						>
							{showConf ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
						</button>
					</div>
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
							Resetting Password...
						</>
					) : (
						"Reset Password"
					)}
				</button>
			</form>
		</div>
	);
}
