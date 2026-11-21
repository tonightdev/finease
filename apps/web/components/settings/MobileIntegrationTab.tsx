"use client";

import { useState } from "react";
import {
  Smartphone,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  Command,
  Zap,
  Layers,
} from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/Button";
import { generateScriptableWidgetCode } from "@/lib/scriptableWidget";

export function MobileIntegrationTab() {
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://finease.app";

  const webhookUrl = `${baseUrl}/api/shortcuts`;
  const widgetUrl = `${baseUrl}/widget`;

  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("finease_token") || ""
      : "";

  const handleCopyScript = () => {
    const code = generateScriptableWidgetCode(baseUrl);
    navigator.clipboard.writeText(code);
    setCopiedScript(true);
    toast.success("Scriptable widget code copied to clipboard!");
    setTimeout(() => setCopiedScript(false), 2500);
  };

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    toast.success("Shortcuts endpoint copied!");
    setTimeout(() => setCopiedWebhook(false), 2500);
  };

  const handleCopyToken = () => {
    if (!token) {
      toast.error("Please log in to generate an active token");
      return;
    }
    navigator.clipboard.writeText(token);
    setCopiedToken(true);
    toast.success("API bearer token copied!");
    setTimeout(() => setCopiedToken(false), 2500);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Overview Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-500/10 via-primary/5 to-emerald-500/10 border border-primary/20 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-xl bg-primary text-white flex items-center justify-center shadow-md shadow-primary/25">
                <Smartphone className="size-4" />
              </div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">
                iOS Shortcuts & Mobile Widgets
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed max-w-xl">
              Connect FinEase directly to Apple Shortcuts, Siri, Action Button,
              and live home screen widgets on both iPhone and Android.
            </p>
          </div>

          <a
            href={widgetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-primary transition-colors shadow-xs"
          >
            Preview Widget
            <ExternalLink className="size-3" />
          </a>
        </div>
      </div>

      {/* Grid: iOS Shortcuts + iOS Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {/* Pillar 1: iOS Shortcuts & Siri */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/5">
            <div className="flex items-center gap-2.5">
              <div className="size-7 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                <Command className="size-4" />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  Apple Shortcuts & Siri
                </h4>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                  One-tap or voice commands
                </p>
              </div>
            </div>
            <span className="text-[7px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              iOS 14+
            </span>
          </div>

          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-white/5 space-y-1.5">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">
                Shortcuts Webhook Endpoint
              </span>
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all select-all">
                <span>{webhookUrl}</span>
                <button
                  onClick={handleCopyWebhook}
                  className="size-7 shrink-0 flex items-center justify-center rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-slate-500 hover:text-primary transition-colors cursor-pointer"
                  title="Copy URL"
                >
                  {copiedWebhook ? (
                    <Check className="size-3 text-emerald-500" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                </button>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                  Authentication Token
                </span>
                <button
                  onClick={handleCopyToken}
                  className="text-[9px] font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {copiedToken ? "Copied" : "Copy Token"}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                Pass this token in your Shortcut&apos;s{" "}
                <code className="text-[10px] bg-slate-200 dark:bg-white/10 px-1 py-0.5 rounded">
                  Authorization: Bearer [token]
                </code>{" "}
                header.
              </p>
            </div>

            <div className="space-y-1.5 pt-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">
                Example Voice Prompts
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-white/5 flex items-center gap-1.5">
                  <Zap className="size-3 text-amber-500 shrink-0" />
                  <span>&quot;Hey Siri, FinEase Status&quot;</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-white/5 flex items-center gap-1.5">
                  <Zap className="size-3 text-emerald-500 shrink-0" />
                  <span>&quot;Hey Siri, Log 50 Coffee&quot;</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Pillar 2: iOS Scriptable Widget */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/5">
            <div className="flex items-center gap-2.5">
              <div className="size-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <Sparkles className="size-4" />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  iOS Native Widget (Scriptable)
                </h4>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                  Home Screen & Lock Screen
                </p>
              </div>
            </div>
            <span className="text-[7px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              Native Look
            </span>
          </div>

          <div className="space-y-3">
            <p className="text-xs text-slate-500 font-medium leading-relaxed">
              Display live Net Worth, Liquid Reserves, and Countdown to upcoming
              insurance policies on your iPhone Home Screen without needing an
              App Store build.
            </p>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-white/5 space-y-2 text-xs">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">
                How to setup in 3 minutes
              </span>
              <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300 font-medium text-[11px]">
                <li>
                  Install the free <strong>Scriptable</strong> app from the App
                  Store.
                </li>
                <li>
                  Tap <strong>+</strong> in Scriptable, paste the copied FinEase
                  code, and save.
                </li>
                <li>
                  Add a Scriptable widget on your iPhone Home Screen and select
                  the script!
                </li>
              </ol>
            </div>

            <Button
              type="button"
              onClick={handleCopyScript}
              className="w-full h-10 rounded-xl text-xs font-bold uppercase tracking-wider"
              leftIcon={
                copiedScript ? (
                  <Check className="size-4 text-emerald-400" />
                ) : (
                  <Copy className="size-4" />
                )
              }
            >
              {copiedScript
                ? "Copied Scriptable Code!"
                : "Copy Scriptable Widget Script"}
            </Button>
          </div>
        </div>
      </div>

      {/* Pillar 3: Android Home Screen & PWA Shortcuts */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/5">
          <div className="flex items-center gap-2.5">
            <div className="size-7 rounded-lg bg-sky-50 dark:bg-sky-500/10 text-sky-500 flex items-center justify-center">
              <Layers className="size-4" />
            </div>
            <div>
              <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Android Widgets & PWA Quick Actions
              </h4>
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                Home screen long-press & WebWidget
              </p>
            </div>
          </div>
          <span className="text-[7px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400">
            Android
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-white/5 space-y-1">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">
              1. App Icon Long-Press
            </span>
            <p className="text-[11px] leading-relaxed">
              When FinEase is installed on Android, long-press the home screen
              icon to instantly launch <strong>Wealth Pulse</strong>,{" "}
              <strong>Expiries</strong>, or <strong>Portfolio</strong>.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-white/5 space-y-1">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">
              2. Android WebWidget / KWGT
            </span>
            <p className="text-[11px] leading-relaxed">
              Use any web widget app (e.g., WebWidget or Hermit) and set the URL
              to{" "}
              <code className="text-primary font-mono text-[10px]">
                {widgetUrl}
              </code>{" "}
              for an auto-refreshing home screen widget.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
