import type { Account } from "@repo/types";

interface AssetClassName {
  id: string;
  name: string;
}

/** Investments added up by category. */
export function investmentMix(
  accounts: Account[],
  assetClasses: AssetClassName[],
): { name: string; value: number }[] {
  const names = new Map(assetClasses.map((c) => [c.id, c.name]));
  const sums = new Map<string, number>();
  for (const a of accounts) {
    if (a.type !== "investment" || a.balance <= 0) continue;
    const name = names.get(a.assetType) ?? "Other investments";
    sums.set(name, (sums.get(name) ?? 0) + a.balance);
  }
  return [...sums].map(([name, value]) => ({ name, value }));
}
