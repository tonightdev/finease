import { useEffect } from "react";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@/store";
import { useAuth } from "@/components/auth/AuthProvider";
import { SNAPSHOT_LIMIT } from "@/lib/refresh";
import { fetchAccounts, fetchSnapshots } from "@/store/slices/accountsSlice";
import { fetchAssetClasses } from "@/store/slices/assetClassesSlice";
import { fetchExpiries } from "@/store/slices/expiriesSlice";
import { fetchLendings } from "@/store/slices/lendingsSlice";
import { fetchStrategy } from "@/store/slices/strategiesSlice";
import { fetchTransactions } from "@/store/slices/transactionsSlice";
import { fetchYearlyExpenses } from "@/store/slices/yearlySlice";

/** Loads what the dashboard and reports show. Recent data is not asked again. */
export function useWealthData() {
  const { user } = useAuth();
  const dispatch = useDispatch<AppDispatch>();
  useEffect(() => {
    if (!user?.uid) return;
    dispatch(fetchAccounts());
    dispatch(fetchSnapshots(SNAPSHOT_LIMIT));
    dispatch(fetchAssetClasses());
    dispatch(fetchTransactions());
    dispatch(fetchStrategy());
    dispatch(fetchExpiries());
    dispatch(fetchYearlyExpenses());
    dispatch(fetchLendings());
  }, [dispatch, user?.uid]);
}
