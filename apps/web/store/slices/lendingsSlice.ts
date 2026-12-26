import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { Lending } from "@repo/types";
import api from "@/lib/api";
import { shouldFetchSlice } from "../cache";

export interface LendingsState {
  items: Lending[];
  loading: boolean;
  error: string | null;
  lastFetched: number | null;
}

const initialState: LendingsState = {
  items: [],
  loading: false,
  error: null,
  lastFetched: null,
};

export type LendingInput = Partial<Omit<Lending, "id" | "userId">>;

export const fetchLendings = createAsyncThunk<
  Lending[],
  { force?: boolean } | void
>(
  "lendings/fetchAll",
  async () => (await api.get<Lending[]>("/finance/lendings")).data,
  {
    condition: (arg, { getState }) => {
      const state = getState() as { lendings: LendingsState };
      return shouldFetchSlice(state.lendings, arg?.force);
    },
  },
);

export const createLending = createAsyncThunk(
  "lendings/create",
  async (data: LendingInput) =>
    (await api.post<Lending>("/finance/lendings", data)).data,
);

export const updateLending = createAsyncThunk(
  "lendings/update",
  async ({ id, data }: { id: string; data: LendingInput }) =>
    (await api.put<Lending>(`/finance/lendings/${id}`, data)).data,
);

export const deleteLending = createAsyncThunk(
  "lendings/delete",
  async (id: string) => {
    await api.delete(`/finance/lendings/${id}`);
    return id;
  },
);

const lendingsSlice = createSlice({
  name: "lendings",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchLendings.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchLendings.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.items = action.payload;
        state.lastFetched = Date.now();
      })
      .addCase(fetchLendings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Could not load";
      })
      .addCase(createLending.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(updateLending.fulfilled, (state, action) => {
        const index = state.items.findIndex((i) => i.id === action.payload.id);
        if (index !== -1) state.items[index] = action.payload;
      })
      .addCase(deleteLending.fulfilled, (state, action) => {
        state.items = state.items.filter((i) => i.id !== action.payload);
      });
  },
});

export default lendingsSlice.reducer;
