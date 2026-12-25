"use client";

import type { User } from "@repo/types";
import React, { createContext, useContext, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch } from "@/store";
import {
  setUser,
  updateUserProfile as reduxUpdateUserProfile,
} from "@/store/slices/userSlice";
import { fetchCategories } from "@/store/slices/categoriesSlice";
import { fetchAssetClasses } from "@/store/slices/assetClassesSlice";
import { fetchGoals } from "@/store/slices/goalsSlice";
import { RootState } from "@/store";
import { clearCachedData, readTokenMap } from "@/lib/session";
import api, {
  signOutToken,
  isTokenOlderThanDays,
  refreshAuthToken,
  parseJwtPayload,
} from "@/lib/api";

type Preferences = User["preferences"];

interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  gender?: string;
  dob?: string;
  phone?: string;
  monthStartDate?: number;
  role?: string;
  budgetTargets?: {
    needs: number;
    wants: number;
    savings: number;
  };
  hasOnboarded?: boolean;
  preferences?: Preferences;
}

interface ApiUserResponse {
  id?: string;
  uid?: string;
  email: string;
  displayName: string;
  role?: string;
  photoURL?: string;
  gender?: string;
  dob?: string;
  phone?: string;
  monthStartDate?: number;
  budgetTargets?: {
    needs: number;
    wants: number;
    savings: number;
  };
  hasOnboarded?: boolean;
  preferences?: Preferences;
}

interface ApiAuthResponse {
  user: ApiUserResponse;
  token: string;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  loginWithGoogle: (
    email?: string,
    name?: string,
    password?: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (updates: Partial<AuthUser>) => Promise<void>;
  resetPassword: (
    email: string,
    newPassword: string,
    currentPassword?: string,
  ) => Promise<void>;
  accounts: AuthUser[];
  switchAccount: (uid: string) => Promise<void>;
  authorizeSubNode: (uid: string) => Promise<void>;
  removeAccount: (uid: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function buildUser(userData: ApiUserResponse): AuthUser {
  const uid = userData.id ?? userData.uid;
  if (!uid) {
    console.warn(
      "API returned user without ID/UID, generating fallback",
      userData.email,
    );
  }
  return {
    uid: uid || `tmp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    email: userData.email,
    displayName: userData.displayName,
    role: userData.role,
    photoURL:
      userData.photoURL ??
      `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(userData.displayName || "User")}`,
    gender: userData.gender,
    dob: userData.dob,
    phone: userData.phone,
    monthStartDate: userData.monthStartDate,
    budgetTargets: userData.budgetTargets,
    hasOnboarded: userData.hasOnboarded,
    preferences: userData.preferences,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.user.profile);
  const [accounts, setAccounts] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem("finease_token");

      const storedAccounts = localStorage.getItem("finease_multi_accounts");

      if (storedAccounts) {
        try {
          const parsed = JSON.parse(storedAccounts);
          if (Array.isArray(parsed) && parsed.length > 0) {
            // Sanitize: filter out entries with empty UIDs
            const sanitized = parsed.filter((a) => !!a.uid);
            setAccounts(sanitized);

            // Pre-hydrate active user immediately matching current token's UID so PWA mobile opens with 0ms lag
            if (token) {
              const payload = parseJwtPayload(token);
              const activeUid =
                (payload?.uid as string) || (payload?.sub as string);
              const matched = sanitized.find((a) => a.uid === activeUid);
              if (matched) {
                dispatch(setUser(matched));
                // Show saved figures at once and update them in the background.
                // A token due for renewal is renewed first: requests sent with
                // the old one while it is replaced could end the session.
                if (!isTokenOlderThanDays(token, 7)) setLoading(false);
              }
            }
          }
        } catch (e) {
          console.error("Failed to parse stored accounts", e);
        }
      }

      if (token) {
        try {
          if (isTokenOlderThanDays(token, 7)) {
            await refreshAuthToken(token);
          }
          const res = await api.get<ApiUserResponse>("/finance/profile");
          const activeUser = buildUser(res.data);
          dispatch(setUser(activeUser));

          // Sync accounts list
          setAccounts((prev) => {
            const exists = prev.find((a) => a.uid === activeUser.uid);
            const updated = exists
              ? prev.map((a) =>
                  a.uid === activeUser.uid ? { ...a, ...activeUser } : a,
                )
              : [...prev, activeUser];
            localStorage.setItem(
              "finease_multi_accounts",
              JSON.stringify(updated),
            );
            return updated;
          });

          // Sync token-mapping for multi-account switching
          const tokenMap = readTokenMap();
          if (!tokenMap[activeUser.uid]) {
            tokenMap[activeUser.uid] = token;
            localStorage.setItem("finease_token_map", JSON.stringify(tokenMap));
          }

          // Fetch data in background without blocking initial render
          void dispatch(fetchCategories());
          void dispatch(fetchAssetClasses());
          void dispatch(fetchGoals());
        } catch (err: unknown) {
          const axiosError = err as { response?: { status?: number } };
          // Only logout on 401 Unauthorized
          if (axiosError.response?.status === 401) {
            localStorage.removeItem("finease_token");
            dispatch({ type: "USER_LOGOUT" });
            dispatch(setUser(null));
          } else if (axiosError.response?.status === 403) {
            window.location.href = "/dashboard";
          } else {
            console.warn(
              "Profile fetch failed, retaining active cached session:",
              err,
            );
          }
        }
      }
      setLoading(false);
    };

    const handleAuthFailure = () => {
      dispatch({ type: "USER_LOGOUT" });
      dispatch(setUser(null));
    };

    window.addEventListener("finease-auth-failure", handleAuthFailure);
    void initAuth();
    return () => {
      window.removeEventListener("finease-auth-failure", handleAuthFailure);
    };
  }, [dispatch]);

  const loginWithGoogle = async (
    email?: string,
    name?: string,
    password?: string,
  ) => {
    const isPWA =
      typeof window !== "undefined" &&
      (window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone ||
        document.referrer.includes("android-app://"));

    if (!password) {
      throw new Error("Password is required");
    }

    const endpoint = name ? "/auth/signup" : "/auth/login";
    const payload = name
      ? { email, name, password, isPWA }
      : { email, password, isPWA };

    const res = await api.post<ApiAuthResponse>(endpoint, payload);
    const { user: userData, token } = res.data;

    const loggedUser = buildUser(userData);
    localStorage.setItem("finease_token", token);

    // Store token-mapping for switching
    const tokenMap = readTokenMap();
    tokenMap[loggedUser.uid] = token;
    localStorage.setItem("finease_token_map", JSON.stringify(tokenMap));

    dispatch(setUser(loggedUser));
    setAccounts((prev) => {
      const updated = prev.find((a) => a.uid === loggedUser.uid)
        ? prev.map((a) => (a.uid === loggedUser.uid ? loggedUser : a))
        : [...prev, loggedUser];
      localStorage.setItem("finease_multi_accounts", JSON.stringify(updated));
      return updated;
    });

    void dispatch(fetchCategories());
    void dispatch(fetchAssetClasses());
    void dispatch(fetchGoals());
  };

  const logout = async () => {
    const currentUid = user?.uid;
    const currentToken = localStorage.getItem("finease_token");
    localStorage.removeItem("finease_token");
    if (currentToken) signOutToken(currentToken);

    if (currentUid) {
      clearCachedData(currentUid);
      const tokenMap = readTokenMap();
      delete tokenMap[currentUid];
      localStorage.setItem("finease_token_map", JSON.stringify(tokenMap));

      const remainingUids = Object.keys(tokenMap);
      if (remainingUids.length > 0) {
        // Switch to the next available account
        const nextUid = remainingUids[0];
        const nextToken = tokenMap[nextUid!]!;
        localStorage.setItem("finease_token", nextToken);

        setAccounts((prev) => {
          const updated = prev.filter((a) => a.uid !== currentUid);
          localStorage.setItem(
            "finease_multi_accounts",
            JSON.stringify(updated),
          );
          return updated;
        });

        window.location.reload();
        return;
      }
    }

    // Full sign out if no other accounts
    setAccounts([]);
    localStorage.removeItem("finease_multi_accounts");
    localStorage.removeItem("finease_token_map");
    dispatch({ type: "USER_LOGOUT" });
    dispatch(setUser(null));
  };

  const switchAccount = async (uid: string) => {
    const tokenMap = readTokenMap();
    let token = tokenMap[uid];
    if (token) {
      if (isTokenOlderThanDays(token, 7)) {
        const refreshed = await refreshAuthToken(token);
        if (refreshed) token = refreshed;
      }
      // Reset current in-memory store to eliminate data leaking between user profiles
      dispatch({ type: "USER_LOGOUT" });
      localStorage.setItem("finease_token", token);
      window.location.href = "/dashboard";
    }
  };

  const removeAccount = (uid: string) => {
    const tokenMap = readTokenMap();
    const activeUid = user?.uid;

    if (uid === activeUid) {
      // If we're removing the active account, just perform a logout (which handles switching)
      void logout();
      return;
    }

    // Otherwise, just remove it from the background list
    if (tokenMap[uid]) signOutToken(tokenMap[uid]);
    clearCachedData(uid);
    delete tokenMap[uid];
    localStorage.setItem("finease_token_map", JSON.stringify(tokenMap));

    setAccounts((prev) => {
      const updated = prev.filter((a) => a.uid !== uid);
      localStorage.setItem("finease_multi_accounts", JSON.stringify(updated));
      return updated;
    });
  };

  const authorizeSubNode = async (uid: string) => {
    try {
      const res = await api.post<{ token: string }>(
        `/admin/impersonate/${uid}`,
      );
      const { token } = res.data;

      // Temporarily swap tokens to fetch the new profile
      const originalToken = localStorage.getItem("finease_token");
      localStorage.setItem("finease_token", token);
      const profileRes = await api.get<ApiUserResponse>("/finance/profile");
      const subUser = buildUser(profileRes.data);

      // Restore original token
      if (originalToken) localStorage.setItem("finease_token", originalToken);
      else localStorage.removeItem("finease_token");

      // Store in token map
      const tokenMap = readTokenMap();
      tokenMap[subUser.uid] = token;
      localStorage.setItem("finease_token_map", JSON.stringify(tokenMap));

      // Add to accounts
      setAccounts((prev) => {
        const updated = prev.find((a) => a.uid === subUser.uid)
          ? prev.map((a) => (a.uid === subUser.uid ? subUser : a))
          : [...prev, subUser];
        localStorage.setItem("finease_multi_accounts", JSON.stringify(updated));
        return updated;
      });
    } catch (err) {
      console.error("Sub-Node Authorization Failed", err);
      throw err;
    }
  };

  const updateProfile = async (updates: Partial<AuthUser>) => {
    if (!user) return;
    // Failures reach the caller, so a form never reports a save that failed.
    await api.put("/finance/profile", updates);
    dispatch(reduxUpdateUserProfile(updates));
  };

  const resetPassword = async (
    email: string,
    newPassword: string,
    currentPassword?: string,
  ) => {
    await api.post("/auth/reset-password", {
      email,
      newPassword,
      currentPassword,
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        loginWithGoogle,
        logout,
        updateProfile,
        resetPassword,
        accounts,
        switchAccount,
        authorizeSubNode,
        removeAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
