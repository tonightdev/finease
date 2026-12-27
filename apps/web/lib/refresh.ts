import type { AppDispatch, RootState } from "@/store";
import { fetchAccounts, fetchSnapshots } from "@/store/slices/accountsSlice";
import { fetchTransactions } from "@/store/slices/transactionsSlice";
import { fetchGoals } from "@/store/slices/goalsSlice";
import { fetchExpiries } from "@/store/slices/expiriesSlice";
import { fetchAssetClasses } from "@/store/slices/assetClassesSlice";
import { fetchCategories } from "@/store/slices/categoriesSlice";
import { fetchSimulations } from "@/store/slices/simulationsSlice";
import { fetchYearlyExpenses } from "@/store/slices/yearlySlice";
import { fetchLendings } from "@/store/slices/lendingsSlice";
import { fetchStrategy } from "@/store/slices/strategiesSlice";

/** The longest history the server gives, so charts show the whole period. */
export const SNAPSHOT_LIMIT = 120;

/**
 * Reloads from the server everything the person has opened (or tried to), plus
 * the figures every page relies on. Figures on screen stay until the new ones
 * arrive. Returns false when at least one part could not be loaded.
 */
export async function refreshData(
  dispatch: AppDispatch,
  getState: () => RootState,
  { includeStrategy = true }: { includeStrategy?: boolean } = {},
): Promise<boolean> {
  const state = getState();
  const force = { force: true };
  const requests: Promise<unknown>[] = [
    dispatch(fetchAccounts(force)),
    dispatch(fetchTransactions(force)),
    dispatch(fetchGoals(force)),
    dispatch(fetchExpiries(force)),
    dispatch(fetchSnapshots({ limit: SNAPSHOT_LIMIT, force: true })),
  ];
  if (state.assetClasses.lastFetched || state.assetClasses.error) {
    requests.push(dispatch(fetchAssetClasses(force)));
  }
  if (state.categories.lastFetched || state.categories.error) {
    requests.push(dispatch(fetchCategories(force)));
  }
  if (state.simulations.lastFetched || state.simulations.error) {
    requests.push(dispatch(fetchSimulations(force)));
  }
  if (state.yearlyExpenses.lastFetched || state.yearlyExpenses.error) {
    requests.push(dispatch(fetchYearlyExpenses(force)));
  }
  if (state.lendings.lastFetched || state.lendings.error) {
    requests.push(dispatch(fetchLendings(force)));
  }
  if (
    includeStrategy &&
    (state.strategies.lastFetched || state.strategies.error)
  ) {
    requests.push(dispatch(fetchStrategy(force)));
  }

  const results = await Promise.all(requests);
  return results.every((result) => {
    const outcome = result as {
      meta?: { requestStatus?: string; condition?: boolean };
    };
    // "condition" means the same request was already running, not a failure.
    return (
      outcome.meta?.requestStatus !== "rejected" || !!outcome.meta.condition
    );
  });
}
