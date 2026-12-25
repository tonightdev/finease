"use client";

import { useAuth } from "./AuthProvider";
import {
  LogIn,
  LogOut,
  User as UserIcon,
  Settings,
  Zap,
  Trash2,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@/store";
import { openModal } from "@/store/slices/uiSlice";

export function UserMenu() {
  const dispatch = useDispatch<AppDispatch>();
  const { user, logout, loading, accounts, switchAccount, removeAccount } =
    useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (loading) {
    return (
      <div className="size-9 rounded-full bg-slate-100 dark:bg-slate-800" />
    );
  }

  if (!user) {
    return (
      <Link
        href="/login"
        className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary-dark text-white text-xs font-bold rounded-lg transition-all"
      >
        <LogIn className="w-4 h-4" />
        <span className="hidden sm:inline">Sign in</span>
      </Link>
    );
  }

  const item =
    "flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 min-h-11 sm:min-h-10 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5";
  const others = accounts.filter((account) => account.uid !== user.uid);

  return (
    <div className="relative ml-0.5" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Account menu"
        aria-expanded={isOpen}
        aria-haspopup="true"
        className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-primary text-sm font-bold text-white transition-transform active:scale-95"
      >
        {user.displayName?.trim().charAt(0).toUpperCase() || (
          <UserIcon className="size-[18px]" />
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 z-[100] mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-white/10 dark:bg-slate-900">
          <div className="mb-1 border-b border-slate-100 px-3 pt-1 pb-3 dark:border-white/10">
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {user.displayName}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {user.email}
            </p>
          </div>

          {user.role !== "admin" && (
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                dispatch(openModal("isQuickShortcutsOpen"));
              }}
              className={`${item} sm:hidden`}
            >
              <Zap className="size-4 text-slate-400" />
              Quick actions
            </button>
          )}
          <Link
            href="/settings"
            onClick={() => setIsOpen(false)}
            className={item}
          >
            <Settings className="size-4 text-slate-400" />
            Settings
          </Link>

          {others.length > 0 && (
            <div className="my-1 border-y border-slate-100 py-1 dark:border-white/10">
              <p className="px-3 pt-2 pb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Switch account
              </p>
              {others.map((account) => (
                <div key={account.uid} className="flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      switchAccount(account.uid);
                    }}
                    className={`${item} min-w-0 flex-1`}
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold dark:bg-white/10">
                      {account.displayName?.charAt(0) || "U"}
                    </span>
                    <span className="truncate">{account.displayName}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeAccount(account.uid)}
                    aria-label={`Remove ${account.displayName} from this device`}
                    title="Remove from this device"
                    className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              logout();
            }}
            className={`${item} text-rose-600 dark:text-rose-400`}
          >
            <LogOut className="size-4" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
