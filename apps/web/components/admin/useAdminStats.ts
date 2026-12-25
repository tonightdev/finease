import { useEffect, useState } from "react";
import type { AdminStats } from "@repo/types";
import api from "@/lib/api";

export function useAdminStats() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let stopped = false;
    api
      .get<AdminStats>("/admin/stats")
      .then((res) => {
        if (stopped) return;
        setStats(res.data);
        setState("ready");
      })
      .catch(() => {
        if (!stopped) setState("failed");
      });
    return () => {
      stopped = true;
    };
  }, []);

  return { stats, state };
}
