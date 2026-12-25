"use client";

import { useState, useEffect } from "react";
import { UserSession } from "@repo/types";
import api from "@/lib/api";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ListCard, ListGrid } from "@/components/ui/ListCard";
import { Smartphone, Monitor, LogOut, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { formatDate, parseUserAgent } from "@/lib/utils";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export function SessionList() {
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [sessionToRevoke, setSessionToRevoke] = useState<UserSession | null>(
    null,
  );

  const [signingOutOthers, setSigningOutOthers] = useState(false);

  const fetchSessions = async () => {
    try {
      const res = await api.get<UserSession[]>("/auth/sessions");
      // Sort by last active (newest first)
      setSessions(
        res.data.sort(
          (a, b) =>
            new Date(b.lastActiveAt).getTime() -
            new Date(a.lastActiveAt).getTime(),
        ),
      );
    } catch (error) {
      console.error("Failed to fetch sessions", error);
      toast.error("Could not load your devices");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();

    const handleTokenRefreshed = () => void fetchSessions();

    window.addEventListener("finease-token-refreshed", handleTokenRefreshed);
    return () => {
      window.removeEventListener(
        "finease-token-refreshed",
        handleTokenRefreshed,
      );
    };
  }, []);

  const handleRevoke = async (id: string) => {
    setRevokingId(id);
    try {
      await api.post("/auth/sessions/revoke", { id });
      toast.success("Device signed out");
      setSessions(sessions.filter((s) => s.id !== id));
    } catch (error) {
      console.error("Failed to revoke session", error);
      toast.error("Could not sign out that device");
    } finally {
      setRevokingId(null);
      setSessionToRevoke(null);
    }
  };

  const handleRevokeOthers = async () => {
    try {
      await api.post("/auth/sessions/revoke-others");
      toast.success("Other devices signed out");
      setSessions(sessions.filter((s) => s.isCurrent));
    } catch (error) {
      console.error("Failed to revoke other sessions", error);
      toast.error("Could not sign out the other devices");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 text-primary animate-spin" />
      </div>
    );
  }

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Your devices
          </h3>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Where you are signed in right now
          </p>
        </div>
        {otherSessionsCount > 0 && (
          <Button
            variant="outline"
            size="xs"
            onClick={() => setSigningOutOthers(true)}
            className="shrink-0"
          >
            Sign out others
          </Button>
        )}
      </div>

      <ListGrid>
        {sessions.map((session) => {
          const {
            isMobile,
            isPWA: uaIsPWA,
            browser,
            os,
          } = parseUserAgent(session.userAgent || "");
          const isPWA = session.isPWA ?? uaIsPWA;
          const name = `${browser || "Browser"} on ${os || "device"}`;
          return (
            <ListCard
              key={session.id}
              icon={isMobile ? Smartphone : Monitor}
              title={name}
              subtitle={
                session.isCurrent
                  ? isPWA
                    ? "Installed app"
                    : "Browser"
                  : `Used ${formatDate(session.lastActiveAt)}`
              }
              badge={
                session.isCurrent ? (
                  <Badge tone="green">This device</Badge>
                ) : undefined
              }
              highlight={session.isCurrent ? "blue" : undefined}
              actions={
                session.isCurrent
                  ? []
                  : [
                      {
                        label: "Sign out",
                        icon: LogOut,
                        danger: true,
                        quick: true,
                        busy: revokingId === session.id,
                        onClick: () => setSessionToRevoke(session),
                      },
                    ]
              }
            />
          );
        })}
      </ListGrid>

      <ConfirmModal
        isOpen={signingOutOthers}
        title="Sign out other devices?"
        message="Every device except this one has to sign in again."
        confirmText="Sign out"
        onConfirm={async () => {
          await handleRevokeOthers();
          setSigningOutOthers(false);
        }}
        onCancel={() => setSigningOutOthers(false)}
      />

      <ConfirmModal
        isOpen={!!sessionToRevoke}
        title="Sign out this device?"
        message={`${parseUserAgent(sessionToRevoke?.userAgent || "").os || "That device"} has to sign in again.`}
        confirmText="Sign out"
        onConfirm={async () => {
          if (sessionToRevoke) {
            await handleRevoke(sessionToRevoke.id);
          }
        }}
        onCancel={() => setSessionToRevoke(null)}
        isDestructive
      />
    </div>
  );
}
