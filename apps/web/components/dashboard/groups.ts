import type { LucideIcon } from "lucide-react";
import { Building2, CreditCard, Landmark, TrendingUp } from "lucide-react";
import type { WealthGroup } from "@/lib/wealth";

export const GROUPS: Record<WealthGroup, { label: string; icon: LucideIcon }> =
  {
    cash: { label: "Cash & bank", icon: Landmark },
    investments: { label: "Investments", icon: TrendingUp },
    property: { label: "Property", icon: Building2 },
    debt: { label: "Loans & cards", icon: CreditCard },
  };
