import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { BudgetStrategy, StrategyEntry } from "@repo/types";
import api from "@/lib/api";
import { shouldFetchSlice } from "../cache";

export interface StrategyState {
  current: BudgetStrategy | null;
  loading: boolean;
  saveLoading: boolean;
  error: string | null;
  lastFetched: number | null;
}

const initialState: StrategyState = {
  current: {
    userId: "",
    basis: "monthly",
    entries: [],
    protocol: { needs: 50, wants: 30, savings: 20 },
  },
  loading: false,
  saveLoading: false,
  error: null,
  lastFetched: null,
};

export const fetchStrategy = createAsyncThunk<
  BudgetStrategy | null,
  { force?: boolean } | void
>(
  "strategies/fetch",
  async () => {
    const response = await api.get<BudgetStrategy | null>("/finance/strategy");
    return response.data;
  },
  {
    condition: (arg, { getState }) => {
      const state = getState() as { strategies: StrategyState };
      return shouldFetchSlice(state.strategies, arg?.force);
    },
  },
);

export const saveStrategy = createAsyncThunk(
  "strategies/save",
  async (data: Partial<BudgetStrategy>) => {
    const response = await api.post<BudgetStrategy>("/finance/strategy", data);
    return response.data;
  },
);

export const addStrategyEntry = createAsyncThunk(
  "strategies/addEntry",
  async (entry: StrategyEntry) => {
    const response = await api.post<BudgetStrategy>(
      "/finance/strategy/entries",
      entry,
    );
    return response.data;
  },
);

export const updateStrategyEntry = createAsyncThunk(
  "strategies/updateEntry",
  async ({ id, data }: { id: string; data: Partial<StrategyEntry> }) => {
    const response = await api.put<BudgetStrategy>(
      `/finance/strategy/entries/${id}`,
      data,
    );
    return response.data;
  },
);

export const removeStrategyEntry = createAsyncThunk(
  "strategies/removeEntry",
  async (id: string) => {
    const response = await api.delete<BudgetStrategy>(
      `/finance/strategy/entries/${id}`,
    );
    return response.data;
  },
);

/** Answers can overtake each other; an older plan never replaces a newer. */
function showSaved(state: StrategyState, saved: BudgetStrategy) {
  const shown = state.current?.updatedAt ?? "";
  if ((saved.updatedAt ?? "") >= shown) state.current = saved;
  state.lastFetched = Date.now();
}

export const strategiesSlice = createSlice({
  name: "strategies",
  initialState,
  reducers: {
    resetStrategy: (state) => {
      state.current = {
        userId: "",
        entries: [],
        protocol: { needs: 50, wants: 30, savings: 20 },
      };
    },
    setStrategyProtocol: (
      state,
      action: PayloadAction<{ needs: number; wants: number; savings: number }>,
    ) => {
      if (state.current) {
        state.current.protocol = action.payload;
      }
    },
    setStrategyEntries: (state, action: PayloadAction<StrategyEntry[]>) => {
      if (state.current) {
        state.current.entries = action.payload;
      }
    },
    setStrategyBasis: (state, action: PayloadAction<"monthly" | "yearly">) => {
      if (state.current) {
        state.current.basis = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStrategy.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchStrategy.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        if (action.payload) {
          state.current = action.payload;
        }
        state.lastFetched = Date.now();
      })
      .addCase(fetchStrategy.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Failed to fetch strategy";
      })
      .addCase(saveStrategy.pending, (state) => {
        state.saveLoading = true;
      })
      .addCase(saveStrategy.fulfilled, (state, action) => {
        state.saveLoading = false;
        state.current = action.payload;
        state.lastFetched = Date.now();
      })
      .addCase(addStrategyEntry.fulfilled, (state, action) => {
        showSaved(state, action.payload);
      })
      .addCase(updateStrategyEntry.fulfilled, (state, action) => {
        showSaved(state, action.payload);
      })
      .addCase(removeStrategyEntry.fulfilled, (state, action) => {
        showSaved(state, action.payload);
      })
      .addMatcher(
        // A linked bill follows the EMI of its loan.
        (action) =>
          [
            "accounts/update/fulfilled",
            "accounts/addLoanChange/fulfilled",
            "accounts/removeLoanChange/fulfilled",
          ].includes(action.type),
        (state) => {
          state.lastFetched = null;
        },
      );
  },
});

export const {
  resetStrategy,
  setStrategyProtocol,
  setStrategyEntries,
  setStrategyBasis,
} = strategiesSlice.actions;
export default strategiesSlice.reducer;
