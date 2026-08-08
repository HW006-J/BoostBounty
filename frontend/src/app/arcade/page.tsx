"use client";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { CreateMatchCard } from "@/components/arcade/CreateMatchCard";
import { RpsCard } from "@/components/arcade/RpsCard";
import { useRpsGames } from "@/hooks/useRpsGames";
import { isDeployed } from "@/lib/contracts";
import { RpsStatus } from "@/lib/status";

export default function ArcadePage() {
  const { games, isLoading, isError, refetch } = useRpsGames();
  const openGames = games.filter((g) => g.status === RpsStatus.WaitingForOpponent);
  const otherGames = games.filter((g) => g.status !== RpsStatus.WaitingForOpponent);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div>
        <h1 className="text-display font-black text-ink">Arcade</h1>
        <p className="mt-2 text-body-lg text-ink-muted">Challenge someone right now — Rock, Paper, Scissors for real stakes.</p>
      </div>

      <div className="mt-8">{isDeployed.rockPaperScissors && <CreateMatchCard />}</div>

      <div className="mt-12">
        <h2 className="text-h2 font-extrabold text-ink">Open matches</h2>
        <div className="mt-5">
          {!isDeployed.rockPaperScissors ? (
            <EmptyState icon="⚙️" title="Contracts not deployed yet" description="Once RockPaperScissors is deployed, matches will show up here." />
          ) : isLoading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-48 animate-pulse rounded-xl bg-surface-2" />
              ))}
            </div>
          ) : isError ? (
            <EmptyState
              icon="⚠️"
              title="Couldn't load matches"
              description="A network hiccup talking to Monad Testnet stopped us loading matches. Try again."
              action={<Button onClick={() => refetch()}>Retry</Button>}
            />
          ) : openGames.length === 0 ? (
            <EmptyState icon="🕹️" title="No open matches" description="Start a match above and wait for a challenger." />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {openGames.map((g) => (
                <RpsCard key={g.id} game={g} />
              ))}
            </div>
          )}
        </div>
      </div>

      {otherGames.length > 0 && (
        <div className="mt-12">
          <h2 className="text-h2 font-extrabold text-ink">Recent matches</h2>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {otherGames.map((g) => (
              <RpsCard key={g.id} game={g} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
