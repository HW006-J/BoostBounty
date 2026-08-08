"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { RequestCard } from "@/components/requests/RequestCard";
import { useRequests } from "@/hooks/useRequests";
import { isDeployed } from "@/lib/contracts";

export default function RequestsPage() {
  const { requests, isLoading, isError, refetch } = useRequests();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-display font-black text-ink">Gaming Requests</h1>
          <p className="mt-2 text-body-lg text-ink-muted">
            Get paid to complete someone else&apos;s gaming objective.
          </p>
        </div>
        <Link href="/requests/new">
          <Button size="lg">Post a bounty</Button>
        </Link>
      </div>

      <div className="mt-10">
        {!isDeployed.gamingRequestEscrow ? (
          <EmptyState
            icon="⚙️"
            title="Contracts not deployed yet"
            description="Once GamingRequestEscrow is deployed and configured, bounties will show up here."
          />
        ) : isLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-64 animate-pulse rounded-xl bg-surface-2" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            icon="⚠️"
            title="Couldn't load bounties"
            description="A network hiccup talking to Monad Testnet stopped us loading bounties. Try again."
            action={<Button onClick={() => refetch()}>Retry</Button>}
          />
        ) : requests.length === 0 ? (
          <EmptyState
            icon="🎮"
            title="No bounties yet"
            description="Be the first to post a gaming task and get someone paid to help you level up."
            action={
              <Link href="/requests/new">
                <Button>Post a bounty</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {requests.map((r) => (
              <RequestCard key={r.id} request={r} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
