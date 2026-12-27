import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { Transaction } from "@repo/types";
import api from "@/lib/api";
import { shouldFetchSlice } from "../cache";

export interface TransactionsState {
  items: Transaction[];
  loading: boolean;
  error: string | null;
  lastFetched: number | null;
}

const initialState: TransactionsState = {
  items: [],
  loading: false,
  error: null,
  lastFetched: null,
};

export const fetchTransactions = createAsyncThunk<
  Transaction[],
  { force?: boolean } | void
>(
  "transactions/fetchAll",
  async () => {
    const response = await api.get<Transaction[]>("/finance/transactions");
    return response.data;
  },
  {
    condition: (arg, { getState }) => {
      const state = getState() as { transactions: TransactionsState };
      return shouldFetchSlice(state.transactions, arg?.force);
    },
  },
);

export const transactionsSlice = createSlice({
  name: "transactions",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTransactions.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchTransactions.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.items = [...action.payload].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
        );
        state.lastFetched = Date.now();
      })
      .addCase(fetchTransactions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Failed to fetch transactions";
      });
  },
});

export default transactionsSlice.reducer;
