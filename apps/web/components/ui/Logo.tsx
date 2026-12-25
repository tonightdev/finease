import { Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

/** The same mark as in the header and on the home screen. */
export function Logo({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-white shadow-lg shadow-primary/20",
        className,
      )}
    >
      <Wallet className="size-1/2" />
    </div>
  );
}
