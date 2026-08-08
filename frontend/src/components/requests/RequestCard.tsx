import Link from "next/link";
import { zeroAddress } from "viem";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { RewardDisplay } from "@/components/ui/RewardDisplay";
import { requestStatusMeta, RequestStatus } from "@/lib/status";
import { formatMon, truncateAddress } from "@/lib/format";
import type { RequestData } from "@/hooks/useRequests";

export function RequestCard({ request }: { request: RequestData }) {
  const meta = requestStatusMeta(request.status);

  return (
    <Link href={`/requests/${request.id}`} className="block">
      <Card interactive className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-3">
          <Badge tone="info">{request.game}</Badge>
          <Badge tone={meta.tone}>{meta.label}</Badge>
        </div>

        <h3 className="mt-4 text-h3 font-extrabold text-ink">{request.taskTitle}</h3>
        <p className="mt-1 text-caption font-semibold text-ink-muted">{request.platform}</p>

        <div className="mt-5">
          <RewardDisplay amount={formatMon(request.reward)} label="Reward" />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-caption text-ink-muted">
          <span className="font-semibold">
            Worker bond: <span className="text-ink">{formatMon(request.workerDeposit)} MON</span>
          </span>
        </div>

        {request.accountAccessRequired && (
          <div className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-md bg-warning-50 px-2.5 py-1 text-caption font-bold text-warning-700">
            🔒 Account access required
          </div>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-caption text-ink-muted">
          <span>By {truncateAddress(request.requester)}</span>
          {request.worker !== zeroAddress && (
            <span>Worker {truncateAddress(request.worker)}</span>
          )}
        </div>

        <div className="mt-4">
          <span className="text-body font-extrabold text-brand-700">
            {request.status === RequestStatus.Open ? "Take bounty →" : "View bounty →"}
          </span>
        </div>
      </Card>
    </Link>
  );
}
