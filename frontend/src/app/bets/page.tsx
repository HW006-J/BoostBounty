"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { BetCard } from "@/components/bets/BetCard";
import { useBets } from "@/hooks/useBets";
import { isDeployed } from "@/lib/contracts";

export default function BetsPage() {
  const { bets, isLoading, isError, refetch } = useBets();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-display font-black text-ink">Friend Bets</h1>
          <p className="mt-2 text-body-lg text-ink-muted">Put MON behind a challenge with a friend.</p>
        </div>
        <Link href="/bets/new">
          <Button size="lg">Create a bet</Button>
        </Link>
      </div>

      <div className="mt-10">
        {!isDeployed.friendBetEscrow ? (
          <EmptyState
            icon="⚙️"
            title="Contracts not deployed yet"
            description="Once FriendBetEscrow is deployed and configured, bets will show up here."
          />
        ) : isLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-56 animate-pulse rounded-xl bg-surface-2" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            icon="⚠️"
            title="Couldn't load bets"
            description="A network hiccup talking to Monad Testnet stopped us loading bets. Try again."
            action={<Button onClick={() => refetch()}>Retry</Button>}
          />
        ) : bets.length === 0 ? (
          <EmptyState
            icon="⚔️"
            title="No bets yet"
            description="Challenge a friend and put MON behind it — winner takes the pot."
            action={
              <Link href="/bets/new">
                <Button>Create a bet</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {bets.map((b) => (
              <BetCard key={b.id} bet={b} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
