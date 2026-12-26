import React, { useState } from "react";
import { Download, Shield } from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { SettingsCard } from "./SettingsCard";
import {
  User as UserType,
  Account,
  Transaction,
  FinancialGoal,
  Expiry,
  Category,
  AssetClass,
  Lending,
} from "@repo/types";

export function DataArchiveTab() {
  const [isExporting, setIsExporting] = useState(false);

  const handleExportData = async () => {
    setIsExporting(true);
    try {
      const [
        profile,
        accountsRes,
        transactionsRes,
        goalsRes,
        expiriesRes,
        categoriesRes,
        assetClassesRes,
        lendings,
      ] = await Promise.all([
        api.get("/finance/profile").then((res) => res.data as UserType),
        api.get("/finance/accounts").then((res) => res.data as Account[]),
        api
          .get("/finance/transactions")
          .then((res) => res.data as Transaction[]),
        api.get("/finance/goals").then((res) => res.data as FinancialGoal[]),
        api.get("/finance/expiries").then((res) => res.data as Expiry[]),
        api.get("/finance/categories").then((res) => res.data as Category[]),
        api
          .get("/finance/asset-classes")
          .then((res) => res.data as AssetClass[]),
        api.get("/finance/lendings").then((res) => res.data as Lending[]),
      ]);

      const data = {
        profile,
        accounts: accountsRes,
        transactions: transactionsRes,
        goals: goalsRes,
        expiries: expiriesRes,
        categories: categoriesRes,
        assetClasses: assetClassesRes,
        lendings,
        exportedAt: new Date().toISOString(),
        version: "1.1.0",
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `finease_full_archive_${new Date().getTime()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Your data was downloaded");
    } catch (err) {
      console.error("Export failed:", err);
      toast.error("The export failed. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <SettingsCard
      icon={Download}
      title="Export your data"
      subtitle="Everything you entered"
      footer={
        <Button
          onClick={handleExportData}
          isLoading={isExporting}
          leftIcon={<Download className="size-4" />}
          className="w-full sm:w-auto"
        >
          Download file
        </Button>
      }
    >
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        One JSON file with everything you entered.
      </p>
      <p className="mt-3 flex items-start gap-2.5 rounded-xl bg-amber-500/10 p-3 text-[13px] leading-relaxed text-amber-800 dark:text-amber-300">
        <Shield aria-hidden className="mt-0.5 size-4 shrink-0" />
        The file is not encrypted. Keep it somewhere private.
      </p>
    </SettingsCard>
  );
}
