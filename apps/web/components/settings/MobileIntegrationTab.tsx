"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  LayoutGrid,
  Mic,
  Smartphone,
} from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/Button";
import { SettingsCard } from "@/components/settings/SettingsCard";
import { generateScriptableWidgetCode } from "@/lib/scriptableWidget";

const TEXT = "text-sm leading-relaxed text-slate-600 dark:text-slate-300";

export function MobileIntegrationTab() {
  const [copied, setCopied] = useState("");
  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://finease.app";

  const copy = async (id: string, text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      toast.success(done);
      setTimeout(() => setCopied(""), 2500);
    } catch {
      toast.error("Could not copy");
    }
  };

  const copyKey = () => {
    const token = localStorage.getItem("finease_token");
    if (!token) {
      toast.error("Please sign in again first");
      return;
    }
    void copy("key", token, "Access key copied");
  };

  const icon = (id: string) =>
    copied === id ? <Check className="size-4" /> : <Copy className="size-4" />;

  return (
    <div className="grid animate-in fade-in grid-cols-1 gap-4 duration-200 lg:grid-cols-2">
      <SettingsCard
        icon={Smartphone}
        title="iPhone widget"
        subtitle="Net worth, cash and the next renewal"
        className="flex flex-col"
      >
        <ol className={`flex-1 list-decimal space-y-1.5 pl-5 ${TEXT}`}>
          <li>
            Install the app <strong>Scriptable</strong>.
          </li>
          <li>
            Tap <strong>+</strong> in it and paste the widget code.
          </li>
          <li>
            Paste your access key at <strong>TOKEN</strong>.
          </li>
          <li>Add its widget to your home screen.</li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() =>
              copy(
                "code",
                generateScriptableWidgetCode(baseUrl),
                "Widget code copied",
              )
            }
            className="flex-1"
            leftIcon={icon("code")}
          >
            Copy widget code
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={copyKey}
            className="flex-1"
            leftIcon={icon("key")}
          >
            Copy access key
          </Button>
        </div>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          The key opens your account. Never share it.
        </p>
      </SettingsCard>

      <SettingsCard
        icon={LayoutGrid}
        title="Android widget"
        subtitle="And shortcuts on the app icon"
        className="flex flex-col"
      >
        <div className={`flex-1 space-y-2 ${TEXT}`}>
          <p>Hold the FinEase icon to open its shortcuts.</p>
          <p>For a widget, use a web page widget app with:</p>
          <p className="rounded-xl bg-slate-50 px-3 py-2 font-mono text-[13px] break-all dark:bg-white/5">
            {baseUrl}/widget
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() =>
              copy("widget", `${baseUrl}/widget`, "Address copied")
            }
            className="flex-1"
            leftIcon={icon("widget")}
          >
            Copy address
          </Button>
          <a
            href="/widget"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-[13px] font-semibold whitespace-nowrap text-slate-600 hover:bg-slate-50 sm:h-9 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
          >
            <ExternalLink className="size-4" />
            See the widget
          </a>
        </div>
      </SettingsCard>

      <SettingsCard
        icon={Mic}
        title="Siri and Apple Shortcuts"
        subtitle="Ask for your net worth by voice"
        className="lg:col-span-2"
      >
        <ol className={`list-decimal space-y-1.5 pl-5 ${TEXT}`}>
          <li>
            In the Shortcuts app, add the action{" "}
            <strong>Get Contents of URL</strong> and paste the address below.
          </li>
          <li>
            Under Headers, add <strong>Authorization</strong> with the value{" "}
            <strong>Bearer</strong>, a space and your access key.
          </li>
          <li>
            Give the shortcut a name, for example &quot;FinEase status&quot;,
            and say it to Siri.
          </li>
        </ol>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <p className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2 font-mono text-[13px] break-all dark:bg-white/5">
            {baseUrl}/api/shortcuts
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                copy("url", `${baseUrl}/api/shortcuts`, "Address copied")
              }
              className="flex-1"
              leftIcon={icon("url")}
            >
              Copy address
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={copyKey}
              className="flex-1"
              leftIcon={icon("key")}
            >
              Copy key
            </Button>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}
