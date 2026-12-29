import type { LucideIcon } from "lucide-react";
import { Building2, CreditCard, Landmark, TrendingUp } from "lucide-react";
import type { Tone } from "@/components/ui/Badge";
import type { WealthGroup } from "@/lib/wealth";

/** Name, icon and colour of each part of the wealth, the same everywhere. */
export const GROUPS: Record<
  WealthGroup,
  { label: string; icon: LucideIcon; color: string; tone: Tone }
> = {
  cash: {
    label: "Cash & bank",
    icon: Landmark,
    color: "var(--chart-3)",
    tone: "green",
  },
  investments: {
    label: "Investments",
    icon: TrendingUp,
    color: "var(--chart-1)",
    tone: "blue",
  },
  property: {
    label: "Property",
    icon: Building2,
    color: "var(--chart-4)",
    tone: "amber",
  },
  debt: {
    label: "Loans & cards",
    icon: CreditCard,
    color: "var(--chart-down)",
    tone: "rose",
  },
};
