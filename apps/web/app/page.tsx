import Link from "next/link";
import {
  Bell,
  CalendarDays,
  FileText,
  Lock,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";

const FEATURES = [
  {
    icon: Sparkles,
    title: "Monthly update",
    text: "Enter your balances once a month to see it grow.",
  },
  {
    icon: TrendingUp,
    title: "Portfolio",
    text: "Investments, property and loans side by side.",
  },
  {
    icon: FileText,
    title: "Reports",
    text: "See how your wealth is split and why it moved.",
  },
  {
    icon: Bell,
    title: "Renewals",
    text: "A reminder before insurance or a passport ends.",
  },
  {
    icon: CalendarDays,
    title: "Monthly plan",
    text: "Plan income, needs, savings and wants.",
  },
  {
    icon: Target,
    title: "Goals",
    text: "See how much to save each month.",
  },
];

export default function LandingPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-10 pb-16 sm:px-6 sm:pt-16">
      <section className="text-center">
        <h1 className="mx-auto max-w-2xl text-4xl leading-tight font-bold tracking-tight text-balance text-slate-900 sm:text-5xl dark:text-white">
          All your money in one place
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-slate-600 dark:text-slate-300">
          See what you own, what you owe and how it changes every month.
        </p>
        <div className="mx-auto mt-7 flex max-w-sm gap-3">
          <Link
            href="/signup"
            className="flex h-12 flex-1 items-center justify-center rounded-xl bg-primary px-3 text-sm whitespace-nowrap font-semibold text-white transition-colors hover:bg-primary/90"
          >
            Create account
          </Link>
          <Link
            href="/login"
            className="flex h-12 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
          >
            Sign in
          </Link>
        </div>
      </section>

      <section className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div
            key={title}
            className="flex gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm sm:flex-col sm:p-5 dark:border-white/10 dark:bg-slate-900"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:text-blue-400">
              <Icon aria-hidden className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {title}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {text}
              </p>
            </div>
          </div>
        ))}
      </section>

      <p className="mt-6 flex items-start justify-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
        App lock, and amounts hidden with one tap.
      </p>
      <p className="mt-10 text-center text-xs text-slate-500 dark:text-slate-400">
        Designed in India. © 2026 FinEase
      </p>
    </div>
  );
}
