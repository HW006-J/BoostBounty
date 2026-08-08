"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { EmptyState } from "@/components/ui/EmptyState";
import { ActivityCard } from "@/components/activity/ActivityCard";
import { useMyActivity, type ActivityItem } from "@/hooks/useMyActivity";

const TABS = [
  { key: "created", label: "Created" },
  { key: "accepted", label: "Accepted" },
  { key: "needsAction", label: "Needs action" },
  { key: "completed", label: "Completed" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function ActivityPage() {
  const [tab, setTab] = useState<TabKey>("needsAction");
  const activity = useMyActivity();

  const items: Record<TabKey, ActivityItem[]> = {
    created: activity.created,
    accepted: activity.accepted,
    needsAction: activity.needsAction,
    completed: activity.completed,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="text-display font-black text-ink">My Activity</h1>
      <p className="mt-2 text-body-lg text-ink-muted">Everything you&apos;ve created or joined, straight from the chain.</p>

      {!activity.isConnected ? (
        <div className="mt-10">
          <EmptyState icon="👛" title="Connect your wallet" description="Connect a wallet to see the requests, bets, and matches tied to your address." />
        </div>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  "rounded-pill px-4 py-2 text-body font-bold transition-colors",
                  tab === t.key ? "bg-brand-600 text-white" : "bg-surface-2 text-ink-muted hover:bg-brand-50 hover:text-brand-700",
                )}
              >
                {t.label}
                {items[t.key].length > 0 && (
                  <span className={cn("ml-2 rounded-pill px-1.5 py-0.5 text-micro", tab === t.key ? "bg-white/20" : "bg-surface")}>
                    {items[t.key].length}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="mt-8">
            {activity.isLoading ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-56 animate-pulse rounded-xl bg-surface-2" />
                ))}
              </div>
            ) : items[tab].length === 0 ? (
              <EmptyState icon="📭" title="Nothing here yet" description={emptyCopy(tab)} />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items[tab].map((item) => (
                  <ActivityCard key={`${item.kind}-${item.data.id}`} item={item} />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function emptyCopy(tab: TabKey) {
  switch (tab) {
    case "created":
      return "You haven't posted a request, bet, or match yet.";
    case "accepted":
      return "You haven't accepted a request, bet, or match yet.";
    case "needsAction":
      return "Nothing needs your attention right now.";
    case "completed":
      return "Nothing has wrapped up yet.";
  }
}
