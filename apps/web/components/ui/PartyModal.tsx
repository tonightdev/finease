"use client";

import { type ReactNode, useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import { haptics } from "@/lib/haptics";
import { celebrate } from "@/lib/motion";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

/** Good news: a popup with a burst of confetti. */
export function PartyModal({
  isOpen,
  onClose,
  icon: Icon,
  title,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!isOpen) return;
    haptics.success();
    celebrate();
  }, [isOpen]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="max-w-xs"
      footer={
        <Button onClick={onClose} className="w-full">
          Great
        </Button>
      }
    >
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <span
          aria-hidden
          className="flex size-16 items-center justify-center rounded-2xl bg-emerald-600 text-white"
        >
          <Icon className="size-8" />
        </span>
        <p className="max-w-full text-sm break-words text-slate-600 dark:text-slate-300">
          {children}
        </p>
      </div>
    </Modal>
  );
}
