"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import type { AxiosError } from "axios";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Input } from "@/components/ui/Input";

export default function SignupPage() {
  const { loginWithGoogle, user } = useAuth();
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (user) {
      router.push("/dashboard");
    }
  }, [user, router]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!userName.trim() || !userEmail.trim()) {
      setError("Please enter your name and email");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setIsLoading(true);
    try {
      await loginWithGoogle(userEmail, userName, password);
      router.push("/dashboard");
    } catch (err) {
      const axiosErr = err as AxiosError<{ message: string }>;
      setError(axiosErr.response?.data?.message ?? axiosErr.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-background-light dark:bg-background-dark p-4 sm:p-8">
      <div className="w-full max-w-md bg-white dark:bg-surface-dark border border-slate-200 dark:border-border-dark p-6 sm:p-8 rounded-2xl shadow-sm flex flex-col gap-6 ">
        <div className="flex flex-col items-center mb-2 gap-3 text-center">
          <Logo className="w-12 h-12 mb-2" />
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Create your account
          </h1>
          <p className="text-sm font-medium text-slate-500">
            All your money in one place.
          </p>
        </div>

        <form onSubmit={handleSignup} className="flex flex-col gap-4">
          {error && (
            <div className="border border-rose-500/20 bg-rose-500/10 p-3 rounded-xl text-[13px] font-medium text-rose-600 dark:text-rose-400 text-center">
              {error}
            </div>
          )}
          <div className="flex flex-col gap-2">
            <label className="block tracking-tight text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Name
            </label>
            <Input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Your name"
              maxLength={100}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="block tracking-tight text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Email
            </label>
            <Input
              type="email"
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="block tracking-tight text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Password
            </label>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
            />
          </div>

          <Button type="submit" isLoading={isLoading} className="w-full mt-2">
            Create account
          </Button>
        </form>

        <p className="text-center text-sm font-medium text-slate-500 dark:text-slate-400">
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-primary font-bold hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
