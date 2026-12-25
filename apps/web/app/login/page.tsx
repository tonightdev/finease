"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import type { AxiosError } from "axios";
import { toast } from "react-hot-toast";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";

function LoginContent() {
  const { loginWithGoogle, user, resetPassword } = useAuth();
  const searchParams = useSearchParams();
  const isAddMode = searchParams.get("mode") === "add";

  const [userEmail, setUserEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Forgot password state
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isResetting, setIsResetting] = useState(false);

  const router = useRouter();
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated || !user) return;

    // Check URL directly to avoid race conditions with useSearchParams hydration
    const urlParams = new URLSearchParams(window.location.search);
    const mode = urlParams.get("mode");

    // Only redirect if NOT explicitly in add mode
    if (mode !== "add") {
      router.push("/dashboard");
    }
  }, [user, router, isHydrated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await loginWithGoogle(userEmail, undefined, password);
      router.push("/dashboard");
    } catch (err) {
      const axiosErr = err as AxiosError<{ message: string }>;
      setError(axiosErr.response?.data?.message ?? axiosErr.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail || !currentPassword || !newPassword) {
      toast.error("Please fill in all three fields");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    setIsResetting(true);
    try {
      await resetPassword(resetEmail, newPassword, currentPassword);
      toast.success("Password changed. You can sign in now.");
      setIsForgotModalOpen(false);
      setResetEmail("");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err: unknown) {
      const axiosErr = err as AxiosError<{ message: string }>;
      toast.error(
        axiosErr.response?.data?.message ||
          "Failed to reset password. Please verify your credentials.",
      );
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-background-light dark:bg-background-dark p-4 sm:p-8">
      <div className="w-full max-w-md bg-white dark:bg-surface-dark border border-slate-200 dark:border-border-dark p-6 sm:p-8 rounded-2xl shadow-sm flex flex-col gap-6 ">
        <div className="flex flex-col items-center mb-2 gap-3 text-center">
          <Logo className="w-12 h-12 mb-2" />
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {isAddMode ? "Add another account" : "Welcome back"}
          </h1>
          <p className="text-sm font-medium text-slate-500">
            {isAddMode
              ? "Sign in, then switch between accounts any time."
              : "Sign in to see your money."}
          </p>
        </div>

        {isAddMode && (
          <button
            onClick={() => router.push("/dashboard")}
            className="text-[13px] font-semibold text-primary hover:underline -mt-4 text-center"
          >
            Back to dashboard
          </button>
        )}

        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          {error && (
            <div className="border border-rose-500/20 bg-rose-500/10 p-3 rounded-xl text-[13px] font-medium text-rose-600 dark:text-rose-400 text-center">
              {error}
            </div>
          )}
          <div className="flex flex-col gap-2">
            <label className="block text-[13px] font-medium text-slate-600 dark:text-slate-300">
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
            <label className="flex items-center justify-between text-[13px] font-medium text-slate-600 dark:text-slate-300">
              <span>Password</span>
              <button
                type="button"
                onClick={() => {
                  setResetEmail(userEmail);
                  setIsForgotModalOpen(true);
                }}
                className="text-primary hover:underline"
              >
                Change password
              </button>
            </label>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
            />
          </div>

          <Button type="submit" isLoading={isLoading} className="w-full mt-2">
            {isAddMode ? "Add account" : "Sign in"}
          </Button>
        </form>

        <p className="text-center text-sm font-medium text-slate-500 dark:text-slate-400">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="text-primary font-bold hover:underline"
          >
            Sign up
          </Link>
        </p>
      </div>

      <Modal
        isOpen={isForgotModalOpen}
        onClose={() => setIsForgotModalOpen(false)}
        title="Change password"
        maxWidth="max-w-sm"
      >
        <p className="mb-4 text-[13px] text-slate-500 dark:text-slate-400">
          You need your current password for this.
        </p>
        <form onSubmit={handleResetPassword} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="block tracking-tight text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Email
            </label>
            <Input
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="block tracking-tight text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Current password
            </label>
            <PasswordInput
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="block tracking-tight text-[13px] font-medium text-slate-600 dark:text-slate-300">
              New password
            </label>
            <PasswordInput
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
            />
          </div>

          <div className="flex gap-3 mt-4">
            <button
              type="button"
              onClick={() => setIsForgotModalOpen(false)}
              className="flex-1 h-11 px-4 rounded-xl text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 transition-all active:scale-[0.98]"
            >
              Cancel
            </button>
            <Button type="submit" isLoading={isResetting} className="flex-1">
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginContent />
    </Suspense>
  );
}
