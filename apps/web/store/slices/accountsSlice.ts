import {
  createSlice,
  createAsyncThunk,
  type PayloadAction,
} from "@reduxjs/toolkit";
import type {
  Account,
  BatchSyncAccountsDto,
  LoanChange,
  LoanTerms,
  WealthSnapshot,
} from "@repo/types";
import api from "@/lib/api";
import { shouldFetchSlice } from "../cache";

export interface AccountsState {
  items: Account[];
  loading: boolean;
  error: string | null;
  lastFetched: number | null;
  snapshots: WealthSnapshot[];
  snapshotsLoading: boolean;
  snapshotsLastFetched: number | null;
}

const initialState: AccountsState = {
  items: [],
  loading: false,
  error: null,
  lastFetched: null,
  snapshots: [],
  snapshotsLoading: false,
  snapshotsLastFetched: null,
};

export const fetchAccounts = createAsyncThunk<
  Account[],
  { force?: boolean } | void
>(
  "accounts/fetchAll",
  async () => {
    const response = await api.get<Account[]>("/finance/accounts");
    return response.data;
  },
  {
    condition: (arg, { getState }) => {
      const state = getState() as { accounts: AccountsState };
      return shouldFetchSlice(state.accounts, arg?.force);
    },
  },
);

export const createAccount = createAsyncThunk(
  "accounts/create",
  async (account: AccountInput) => {
    const response = await api.post<Account>("/finance/accounts", account);
    return response.data;
  },
);

export const deleteAccount = createAsyncThunk(
  "accounts/delete",
  async (id: string) => {
    await api.delete(`/finance/accounts/${id}`);
    return id;
  },
);

/** A loan is sent with how it should be worked out. */
export type AccountInput = Partial<Account> & { loanTerms?: LoanTerms };

export const addLoanChange = createAsyncThunk(
  "accounts/addLoanChange",
  async ({ id, change }: { id: string; change: Omit<LoanChange, "id"> }) => {
    const response = await api.post<Account>(
      `/finance/accounts/${id}/loan-changes`,
      change,
    );
    return response.data;
  },
);

export const removeLoanChange = createAsyncThunk(
  "accounts/removeLoanChange",
  async ({ id, changeId }: { id: string; changeId: string }) => {
    const response = await api.delete<Account>(
      `/finance/accounts/${id}/loan-changes/${changeId}`,
    );
    return response.data;
  },
);

export const updateAccount = createAsyncThunk(
  "accounts/update",
  async ({ id, data }: { id: string; data: AccountInput }) => {
    const response = await api.put<Account>(`/finance/accounts/${id}`, data);
    return response.data;
  },
);

export const batchSyncAccounts = createAsyncThunk(
  "accounts/batchSync",
  async (dto: BatchSyncAccountsDto) => {
    const response = await api.post<{
      updatedAccounts: Account[];
      snapshot: WealthSnapshot;
    }>("/finance/accounts/batch-sync", dto);
    return response.data;
  },
);

export const fetchSnapshots = createAsyncThunk<
  WealthSnapshot[],
  number | { limit?: number; force?: boolean } | void
>(
  "accounts/fetchSnapshots",
  async (arg) => {
    const limit = typeof arg === "number" ? arg : (arg?.limit ?? 12);
    const response = await api.get<WealthSnapshot[]>(
      `/finance/snapshots?limit=${limit}`,
    );
    return response.data;
  },
  {
    condition: (arg, { getState }) => {
      const force = typeof arg === "object" && arg?.force;
      if (force) return true;
      const state = getState() as { accounts: AccountsState };
      // Prevent duplicate concurrent requests in-flight
      if (state.accounts.snapshotsLoading) return false;
      return true;
    },
  },
);

export const deleteSnapshotAction = createAsyncThunk(
  "accounts/deleteSnapshot",
  async (snapshotId: string) => {
    const response = await api.delete<{
      success: boolean;
      id: string;
      revertedAccounts: Account[];
    }>(`/finance/snapshots/${snapshotId}`);
    return response.data;
  },
);

export const updateSnapshotAction = createAsyncThunk(
  "accounts/updateSnapshot",
  async ({
    id,
    data,
  }: {
    id: string;
    data: { note?: string; accountBalances?: Record<string, number> };
  }) => {
    const response = await api.put<{
      snapshot: WealthSnapshot;
      updatedAccounts: Account[];
    }>(`/finance/snapshots/${id}`, data);
    return response.data;
  },
);

export function replaceAccount(
  state: AccountsState,
  action: PayloadAction<Account>,
): void {
  const index = state.items.findIndex((acc) => acc.id === action.payload.id);
  if (index !== -1) state.items[index] = action.payload;
}

const accountsSlice = createSlice({
  name: "accounts",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAccounts.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAccounts.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.items = action.payload;
        state.lastFetched = Date.now();
      })
      .addCase(fetchAccounts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Failed to fetch accounts";
      })
      .addCase(createAccount.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(deleteAccount.fulfilled, (state, action) => {
        state.items = state.items.filter((acc) => acc.id !== action.payload);
      })
      .addCase(updateAccount.fulfilled, replaceAccount)
      .addCase(addLoanChange.fulfilled, replaceAccount)
      .addCase(removeLoanChange.fulfilled, replaceAccount)
      .addCase(batchSyncAccounts.fulfilled, (state, action) => {
        action.payload.updatedAccounts.forEach((updated) => {
          const index = state.items.findIndex((a) => a.id === updated.id);
          if (index !== -1) {
            state.items[index] = updated;
          }
        });
        if (action.payload.snapshot) {
          state.snapshots.unshift(action.payload.snapshot);
        }
      })
      .addCase(fetchSnapshots.pending, (state) => {
        state.snapshotsLoading = true;
      })
      .addCase(fetchSnapshots.fulfilled, (state, action) => {
        state.snapshotsLoading = false;
        state.snapshots = action.payload;
        state.snapshotsLastFetched = Date.now();
      })
      .addCase(fetchSnapshots.rejected, (state) => {
        state.snapshotsLoading = false;
      })
      .addCase(deleteSnapshotAction.fulfilled, (state, action) => {
        if (state.snapshots) {
          state.snapshots = state.snapshots.filter(
            (s) => s.id !== action.payload.id,
          );
        }
        if (
          action.payload.revertedAccounts &&
          action.payload.revertedAccounts.length > 0
        ) {
          action.payload.revertedAccounts.forEach((reverted) => {
            const index = state.items.findIndex((a) => a.id === reverted.id);
            if (index !== -1) {
              state.items[index] = reverted;
            }
          });
        }
      })
      .addCase(updateSnapshotAction.fulfilled, (state, action) => {
        if (state.snapshots && action.payload.snapshot) {
          const index = state.snapshots.findIndex(
            (s) => s.id === action.payload.snapshot.id,
          );
          if (index !== -1) {
            state.snapshots[index] = action.payload.snapshot;
          }
        }
        if (
          action.payload.updatedAccounts &&
          action.payload.updatedAccounts.length > 0
        ) {
          action.payload.updatedAccounts.forEach((updated) => {
            const index = state.items.findIndex((a) => a.id === updated.id);
            if (index !== -1) {
              state.items[index] = updated;
            }
          });
        }
      });
  },
});

export default accountsSlice.reducer;
