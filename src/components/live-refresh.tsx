"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

const TABLES = ["tests", "syllabus_topics", "phases", "subjects", "marks"] as const;
/** Statuses change with the clock (Today -> Done), so refresh periodically too. */
const PERIODIC_REFRESH_MS = 5 * 60 * 1000;

/**
 * Keeps server-rendered pages current: refreshes when an admin changes the
 * schedule (Supabase Realtime), when the tab regains focus, and every 5 minutes.
 */
export function LiveRefresh() {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const refreshSoon = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 400);
    };

    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    let supabase: ReturnType<typeof createClient> | null = null;
    try {
      supabase = createClient();
      channel = supabase.channel("schedule-changes");
      for (const table of TABLES) {
        channel.on("postgres_changes", { event: "*", schema: "public", table }, refreshSoon);
      }
      channel.subscribe();
    } catch {
      // Realtime is an enhancement; focus and periodic refresh still work.
    }

    const onVisible = () => {
      if (document.visibilityState === "visible") refreshSoon();
    };
    document.addEventListener("visibilitychange", onVisible);
    const interval = setInterval(refreshSoon, PERIODIC_REFRESH_MS);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(interval);
      if (timer.current) clearTimeout(timer.current);
      if (supabase && channel) void supabase.removeChannel(channel);
    };
  }, [router]);

  return null;
}
