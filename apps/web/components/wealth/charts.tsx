import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/Skeleton";
import { loadPart } from "@/lib/lazy";

const loading = () => <Skeleton className="h-56 w-full rounded-xl sm:h-64" />;

// The chart library is large, so it loads after the figures are visible.
export const BalanceChart = dynamic(
  () => loadPart(() => import("./BalanceChart")),
  { ssr: false, loading },
);
export const MonthBars = dynamic(() => loadPart(() => import("./MonthBars")), {
  ssr: false,
  loading,
});
