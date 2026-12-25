import { Suspense } from "react";
import type { Metadata } from "next";
import ReportsPageClient from "./ReportsPageClient";

export const metadata: Metadata = {
  title: "Reports | FinEase",
  description: "How your net worth, investments and loans change over time.",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ReportsPageClient />
    </Suspense>
  );
}
