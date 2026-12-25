import { Wallet } from "lucide-react";

/** Shown for a moment while the app checks its lock. */
export function SplashScreen() {
  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-4 bg-white dark:bg-[#020408]">
      <div className="flex size-16 items-center justify-center rounded-2xl bg-primary text-white">
        <Wallet className="size-9" />
      </div>
      <p className="text-2xl font-extrabold tracking-tighter text-slate-900 dark:text-white">
        Fin<span className="text-primary">Ease</span>
      </p>
    </div>
  );
}
