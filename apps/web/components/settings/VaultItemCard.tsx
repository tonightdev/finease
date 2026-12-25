"use client";

import React from "react";
import type { LucideIcon } from "lucide-react";
import { Check, Copy, Eye, EyeOff, KeyRound, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { ListCard } from "@/components/ui/ListCard";
import type { VaultItem } from "@repo/types";

export interface VaultItemCardProps {
  item: VaultItem;
  cached?: { username: string; password: string; notes?: string };
  isRevealed: boolean;
  copiedId: string | null;
  onToggleReveal: (item: VaultItem) => void;
  onCopyUsername: (item: VaultItem) => void;
  onCopyPassword: (item: VaultItem) => void;
  onEdit: (item: VaultItem) => void;
  onDelete: (item: VaultItem) => void;
}

export function VaultItemCard({
  item,
  cached,
  isRevealed,
  copiedId,
  onToggleReveal,
  onCopyUsername,
  onCopyPassword,
  onEdit,
  onDelete,
}: VaultItemCardProps) {
  const displayUsername = cached ? cached.username : "••••••••";
  const displayPassword = isRevealed
    ? cached?.password || "••••••••"
    : "••••••••••••";

  return (
    <ListCard
      letter={item.title.charAt(0)}
      tone="violet"
      title={item.title}
      subtitle={
        <>
          <span className="capitalize">{item.category}</span>
          {item.websiteUrl && (
            <>
              {" · "}
              <a
                href={
                  item.websiteUrl.startsWith("http")
                    ? item.websiteUrl
                    : `https://${item.websiteUrl}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="relative z-10 text-primary hover:underline dark:text-blue-400"
              >
                {item.websiteUrl.replace(/^https?:\/\/(www\.)?/, "")}
              </a>
            </>
          )}
        </>
      }
      onEdit={() => onEdit(item)}
      onDelete={() => onDelete(item)}
    >
      {/* Shown in full once revealed, so each gets its own line. */}
      <div className={cn("grid gap-1.5", !isRevealed && "grid-cols-2")}>
        <Field
          icon={User}
          text={cached ? displayUsername || "None" : "Username"}
          full={isRevealed}
        >
          <FieldButton
            label="Copy username"
            icon={copiedId === `${item.id}-user` ? Check : Copy}
            onClick={() => onCopyUsername(item)}
          />
        </Field>
        <Field icon={KeyRound} text={displayPassword} full={isRevealed}>
          <FieldButton
            label={isRevealed ? "Hide password" : "Show password"}
            icon={isRevealed ? EyeOff : Eye}
            onClick={() => onToggleReveal(item)}
          />
          <FieldButton
            label="Copy password"
            icon={copiedId === `${item.id}-pass` ? Check : Copy}
            onClick={() => onCopyPassword(item)}
          />
        </Field>
      </div>

      {cached?.notes && (
        <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
          {cached.notes}
        </p>
      )}
    </ListCard>
  );
}

function Field({
  icon: Icon,
  text,
  full,
  children,
}: {
  icon: LucideIcon;
  text: string;
  full: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 rounded-lg bg-slate-50 pl-2 dark:bg-white/5">
      <Icon aria-hidden className="size-3.5 shrink-0 text-slate-400" />
      <span
        className={cn(
          "min-w-0 flex-1 font-mono text-xs text-slate-800 select-all dark:text-slate-200",
          full ? "break-all" : "truncate",
        )}
      >
        {text}
      </span>
      <span className="flex shrink-0">{children}</span>
    </div>
  );
}

function FieldButton({
  label,
  icon: Icon,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-primary"
    >
      <Icon
        aria-hidden
        className={Icon === Check ? "size-3.5 text-emerald-500" : "size-3.5"}
      />
    </button>
  );
}
