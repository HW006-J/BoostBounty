import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { RewardDisplay } from "@/components/ui/RewardDisplay";
import { rpsStatusMeta, RpsStatus } from "@/lib/status";
import { formatMon, truncateAddress } from "@/lib/format";
import type { RpsGameData } from "@/hooks/useRpsGames";

export function RpsCard({ game }: { game: RpsGameData }) {
  const meta = rpsStatusMeta(game.status);

  return (
    <Link href={`/arcade/${game.id}`} className="block">
      <Card interactive className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-3">
          <Badge tone="warning">Rock Paper Scissors</Badge>
          <Badge tone={meta.tone}>{meta.label}</Badge>
        </div>

        <div className="mt-5">
          <RewardDisplay amount={formatMon(game.stake * 2n)} label="Total pot" />
        </div>

        <p className="mt-3 text-caption font-semibold text-ink-muted">{formatMon(game.stake)} MON each</p>

        <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-caption text-ink-muted">
          <span>By {truncateAddress(game.creator)}</span>
        </div>

        <div className="mt-4">
          <span className="text-body font-extrabold text-brand-700">
            {game.status === RpsStatus.WaitingForOpponent ? "Join match →" : "View match →"}
          </span>
        </div>
      </Card>
    </Link>
  );
}
