"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "./Button";
import { useVisibleArea } from "@/lib/useVisibleArea";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: string;
  className?: string;
  bodyClassName?: string;
  footerClassName?: string;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  maxWidth = "max-w-md",
  className = "",
  bodyClassName,
  footerClassName = "",
}: ModalProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Once something was typed, only the close and cancel buttons close the form,
  // so a stray tap cannot throw the entries away.
  const hasInputRef = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useVisibleArea(layerRef, isOpen);

  const dismiss = () => {
    if (!hasInputRef.current) onClose();
  };

  // Keyboard and screen reader support: move into the dialog, stay inside it,
  // close with Escape and return to where the person was.
  useEffect(() => {
    if (!isOpen) return;
    hasInputRef.current = false;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialogRef.current?.contains(previous)) dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      const dialog = dialogRef.current;
      const open = document.querySelectorAll('[role="dialog"]');
      if (!dialog || open[open.length - 1] !== dialog) return;
      if (event.key === "Escape" && !event.defaultPrevented) {
        if (!hasInputRef.current) onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = [
        ...dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]',
        ),
      ].filter((element) => element.offsetParent !== null);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previous?.focus?.({ preventScroll: true });
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div ref={layerRef} className="popup-layer z-[100]">
          {/* Backdrop with tap-outside dismissal */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={dismiss}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-slate-950/60"
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            tabIndex={-1}
            onInput={() => {
              hasInputRef.current = true;
            }}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: "tween", duration: 0.18, ease: "easeOut" }}
            className={`popup ${maxWidth} ${className}`}
          >
            {/* Title and close button */}
            {title ? (
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 py-2 pr-2 pl-4 sm:py-3 sm:pr-3 sm:pl-5 dark:border-white/5">
                {typeof title === "string" ? (
                  <h3
                    id={titleId}
                    className="text-base font-bold text-slate-900 dark:text-white tracking-tight"
                  >
                    {title}
                  </h3>
                ) : (
                  <div id={titleId} className="min-w-0 flex-1">
                    {title}
                  </div>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  aria-label="Close"
                  className="h-10 w-10 p-0 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <div className="absolute top-3.5 right-3.5 z-10">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  aria-label="Close"
                  className="h-10 w-10 p-0 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}

            {/* Scrolls when it does not fit; title and buttons stay in view. */}
            <div className={`popup-body ${bodyClassName ?? "p-4 sm:p-5"}`}>
              {children}
            </div>

            {/* Optional Footer */}
            {footer && (
              <div
                className={`px-4 py-3 border-t border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-slate-950/50 shrink-0 ${footerClassName}`}
              >
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default Modal;
