import Link from "next/link";
import { zeroAddress } from "viem";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { RewardDisplay } from "@/components/ui/RewardDisplay";
import { betStatusMeta, BetStatus } from "@/lib/status";
import { formatMon, truncateAddress } from "@/lib/format";
import type { BetData } from "@/hooks/useBets";

export function BetCard({ bet }: { bet: BetData }) {
  const meta = betStatusMeta(bet.status);
  const hasOpponent = bet.opponent !== zeroAddress;

  return (
    <Link href={`/bets/${bet.id}`} className="block">
      <Card interactive className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-3">
          <Badge tone="brand">Friend bet</Badge>
          <Badge tone={meta.tone}>{meta.label}</Badge>
        </div>

        <h3 className="mt-4 text-h3 font-extrabold text-ink">{bet.challenge}</h3>

        <div className="mt-5">
          <RewardDisplay
            amount={formatMon(hasOpponent ? bet.stake * 2n : bet.stake)}
            label={hasOpponent ? "Total pot" : "Stake"}
          />
        </div>

        <p className="mt-3 text-caption font-semibold text-ink-muted">
          {formatMon(bet.stake)} MON each
        </p>

        <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-caption text-ink-muted">
          <span>By {truncateAddress(bet.creator)}</span>
          {hasOpponent && <span>vs {truncateAddress(bet.opponent)}</span>}
        </div>

        <div className="mt-4">
          <span className="text-body font-extrabold text-brand-700">
            {bet.status === BetStatus.Open ? "Accept challenge →" : "View bet →"}
          </span>
        </div>
      </Card>
    </Link>
  );
}
