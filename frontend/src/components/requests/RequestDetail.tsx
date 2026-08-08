"use client";

import { useState } from "react";
import Link from "next/link";
import { zeroAddress } from "viem";
import { useAccount, useReadContract } from "wagmi";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { RewardDisplay } from "@/components/ui/RewardDisplay";
import { ProgressFlow } from "@/components/ui/ProgressFlow";
import { TxStatus } from "@/components/ui/TxStatus";
import { Celebration } from "@/components/ui/Celebration";
import { EmptyState } from "@/components/ui/EmptyState";
import { Textarea, Label } from "@/components/ui/Input";
import { LichessVerificationCard } from "@/components/requests/LichessVerificationCard";
import { useRequest } from "@/hooks/useRequests";
import { useTxFlow } from "@/hooks/useTxFlow";
import { contracts } from "@/lib/contracts";
import { formatMon, truncateAddress, formatDeadline, formatRelativeTime, isPast } from "@/lib/format";
import { RequestStatus, requestStatusMeta, requestStepIndex, requestSteps } from "@/lib/status";
import { decodeLichessEvidence, formatSpeed, formatTimeControl, isLichessRequest } from "@/lib/lichess";

export function RequestDetail({ id }: { id: number }) {
  const { address } = useAccount();
  const { request, refetch } = useRequest(id);
  const { phase, error, hash, chainId, execute, reset } = useTxFlow();
  const [evidence, setEvidence] = useState("");

  const { data: arbiter } = useReadContract({
    address: contracts.gamingRequestEscrow.address,
    abi: contracts.gamingRequestEscrow.abi,
    functionName: "arbiter",
    query: { enabled: Boolean(contracts.gamingRequestEscrow.address) },
  });

  if (!request || request.requester === zeroAddress) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          icon="🔍"
          title="Bounty not found"
          description="This request doesn't exist, or hasn't loaded from the chain yet."
          action={
            <Link href="/requests">
              <Button variant="secondary">Back to requests</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const meta = requestStatusMeta(request.status);
  const stepIndex = requestStepIndex(request.status);
  const interrupted =
    request.status === RequestStatus.Disputed
      ? { label: "Disputed" }
      : request.status === RequestStatus.Cancelled || request.status === RequestStatus.Reclaimed
        ? { label: meta.label }
        : null;

  const isRequester = Boolean(address && address.toLowerCase() === request.requester.toLowerCase());
  const isWorker = Boolean(
    address && request.worker !== zeroAddress && address.toLowerCase() === request.worker.toLowerCase(),
  );
  const isArbiter = Boolean(address && arbiter && address.toLowerCase() === (arbiter as string).toLowerCase());
  const busy = phase === "wallet" || phase === "confirming";

  const contractCall = {
    address: contracts.gamingRequestEscrow.address,
    abi: contracts.gamingRequestEscrow.abi,
  } as const;

  async function run(fn: () => Promise<unknown>) {
    try {
      await fn();
      await refetch();
      setTimeout(reset, 2500);
    } catch {
      // surfaced via TxStatus
    }
  }

  const paidToWorker = request.status === RequestStatus.Approved && isWorker;
  const isLichess = isLichessRequest(request.game, request.platform);
  const acceptedAtMs = Number(request.completionDeadline - request.completionWindow) * 1000;
  const lichessEvidence = request.evidenceURI ? decodeLichessEvidence(request.evidenceURI) : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link href="/requests" className="text-caption font-bold text-brand-700 hover:text-brand-800">
        ← All requests
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone="info">{request.game}</Badge>
            <Badge tone={meta.tone}>{meta.label}</Badge>
          </div>
          <h1 className="mt-3 text-display font-black text-ink">{request.taskTitle}</h1>
          <p className="mt-1 text-body-lg font-semibold text-ink-muted">{request.platform}</p>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <ProgressFlow steps={requestSteps} activeIndex={stepIndex} interrupted={interrupted} />
          </Card>

          {paidToWorker && <Celebration title="🏆 Bounty complete" amount={formatMon(request.reward + request.workerDeposit)} />}

          {request.description && (
            <Card>
              <h2 className="text-h3 font-extrabold text-ink">Description</h2>
              <p className="mt-2 whitespace-pre-wrap text-body text-ink-muted">{request.description}</p>
            </Card>
          )}

          {request.accountAccessRequired && (
            <Card className="border-warning-200 bg-warning-50">
              <div className="flex items-start gap-3">
                <span className="text-2xl" aria-hidden="true">
                  🔒
                </span>
                <div>
                  <p className="text-body font-extrabold text-warning-800">
                    Private account access required after acceptance
                  </p>
                  <p className="mt-1 text-caption text-warning-700">
                    Credentials are never stored onchain. The requester and worker coordinate
                    access privately once the bounty is accepted.
                  </p>
                </div>
              </div>
            </Card>
          )}

          {request.evidenceURI && lichessEvidence && (
            <Card className="border-success-200 bg-success-50">
              <div className="flex items-center gap-2">
                <span className="text-xl text-success-700" aria-hidden="true">
                  ✓
                </span>
                <span className="text-caption font-extrabold uppercase tracking-wide text-success-700">
                  Verified by Lichess
                </span>
              </div>
              <p className="mt-3 text-h3 font-extrabold text-ink">
                {lichessEvidence.username} beat {lichessEvidence.opponent}
              </p>
              <p className="mt-1 text-body font-semibold text-ink-muted">
                {formatSpeed(lichessEvidence)}
                {formatTimeControl(lichessEvidence) ? ` • ${formatTimeControl(lichessEvidence)}` : ""}
                {" • Finished "}
                {formatRelativeTime(lichessEvidence.endedAt)}
              </p>
              <a
                href={lichessEvidence.url}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-body font-extrabold text-brand-700 hover:text-brand-800"
              >
                View game on Lichess ↗
              </a>
            </Card>
          )}

          {request.evidenceURI && !lichessEvidence && (
            <Card>
              <h2 className="text-h3 font-extrabold text-ink">Evidence submitted</h2>
              <p className="mt-2 whitespace-pre-wrap break-words text-body text-ink-muted">
                {request.evidenceURI}
              </p>
            </Card>
          )}

          <Card>
            <h2 className="text-h3 font-extrabold text-ink">Actions</h2>
            <div className="mt-4 space-y-4">
              {request.status === RequestStatus.Open && isRequester && !isPast(request.acceptanceDeadline) && (
                <Button
                  variant="danger"
                  disabled={busy}
                  loading={busy}
                  onClick={() =>
                    run(() => execute({ ...contractCall, functionName: "cancelRequest", args: [BigInt(id)] }))
                  }
                >
                  Cancel bounty
                </Button>
              )}

              {request.status === RequestStatus.Open && isRequester && isPast(request.acceptanceDeadline) && (
                <Button
                  disabled={busy}
                  loading={busy}
                  onClick={() =>
                    run(() =>
                      execute({ ...contractCall, functionName: "reclaimExpiredAcceptance", args: [BigInt(id)] }),
                    )
                  }
                >
                  Reclaim reward
                </Button>
              )}

              {request.status === RequestStatus.Open && !isRequester && (
                <Button
                  disabled={busy || !address}
                  loading={busy}
                  onClick={() =>
                    run(() =>
                      execute({
                        ...contractCall,
                        functionName: "acceptRequest",
                        args: [BigInt(id)],
                        value: request.workerDeposit,
                      }),
                    )
                  }
                >
                  {address ? `Take bounty — lock ${formatMon(request.workerDeposit)} MON` : "Connect wallet to accept"}
                </Button>
              )}

              {request.status === RequestStatus.Accepted && isWorker && isLichess && (
                <LichessVerificationCard
                  acceptedAtMs={acceptedAtMs}
                  busy={busy}
                  onSubmit={(evidenceURI) =>
                    run(() =>
                      execute({
                        ...contractCall,
                        functionName: "submitEvidence",
                        args: [BigInt(id), evidenceURI],
                      }),
                    )
                  }
                />
              )}

              {request.status === RequestStatus.Accepted && isWorker && !isLichess && (
                <div>
                  <Label htmlFor="evidence">Evidence of completion</Label>
                  <Textarea
                    id="evidence"
                    placeholder="Link a clip, screenshot, or describe what you did…"
                    value={evidence}
                    onChange={(e) => setEvidence(e.target.value)}
                  />
                  <Button
                    className="mt-3"
                    disabled={busy || evidence.trim().length === 0}
                    loading={busy}
                    onClick={() =>
                      run(() =>
                        execute({
                          ...contractCall,
                          functionName: "submitEvidence",
                          args: [BigInt(id), evidence.trim()],
                        }),
                      )
                    }
                  >
                    Submit evidence
                  </Button>
                </div>
              )}

              {request.status === RequestStatus.Accepted && isRequester && isPast(request.completionDeadline) && (
                <Button
                  disabled={busy}
                  loading={busy}
                  onClick={() =>
                    run(() =>
                      execute({ ...contractCall, functionName: "reclaimAfterWorkerTimeout", args: [BigInt(id)] }),
                    )
                  }
                >
                  Worker missed the deadline — reclaim funds
                </Button>
              )}

              {request.status === RequestStatus.Accepted && isRequester && !isPast(request.completionDeadline) && (
                <p className="text-body text-ink-muted">Waiting for the worker to submit evidence.</p>
              )}

              {request.status === RequestStatus.Submitted && isRequester && (
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="success"
                    disabled={busy}
                    loading={busy}
                    onClick={() => run(() => execute({ ...contractCall, functionName: "approve", args: [BigInt(id)] }))}
                  >
                    Approve & pay worker
                  </Button>
                  <Button
                    variant="danger"
                    disabled={busy}
                    loading={busy}
                    onClick={() => run(() => execute({ ...contractCall, functionName: "dispute", args: [BigInt(id)] }))}
                  >
                    Dispute
                  </Button>
                </div>
              )}

              {request.status === RequestStatus.Submitted && isWorker && (
                <p className="text-body text-ink-muted">Waiting for the requester to review your evidence.</p>
              )}

              {request.status === RequestStatus.Disputed && isArbiter && (
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="success"
                    disabled={busy}
                    loading={busy}
                    onClick={() =>
                      run(() => execute({ ...contractCall, functionName: "resolveDispute", args: [BigInt(id), true] }))
                    }
                  >
                    Resolve: worker wins
                  </Button>
                  <Button
                    variant="danger"
                    disabled={busy}
                    loading={busy}
                    onClick={() =>
                      run(() => execute({ ...contractCall, functionName: "resolveDispute", args: [BigInt(id), false] }))
                    }
                  >
                    Resolve: requester wins
                  </Button>
                </div>
              )}

              {request.status === RequestStatus.Disputed && !isArbiter && (
                <p className="text-body text-ink-muted">
                  This bounty is disputed and being reviewed by the arbiter.
                </p>
              )}

              {(request.status === RequestStatus.Approved ||
                request.status === RequestStatus.Resolved ||
                request.status === RequestStatus.Cancelled ||
                request.status === RequestStatus.Reclaimed) && (
                <p className="text-body text-ink-muted">
                  {request.status === RequestStatus.Approved && "Reward and deposit have been paid to the worker."}
                  {request.status === RequestStatus.Resolved && "Resolved by the arbiter — funds have been distributed."}
                  {request.status === RequestStatus.Cancelled && "Cancelled — reward refunded to the requester."}
                  {request.status === RequestStatus.Reclaimed && "Reclaimed by the requester."}
                </p>
              )}

              <TxStatus phase={phase} hash={hash} chainId={chainId} contractAddress={contracts.gamingRequestEscrow.address} error={error} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <RewardDisplay amount={formatMon(request.reward)} label="Reward" />
            <div className="mt-6 border-t border-border pt-4">
              <RewardDisplay
                amount={formatMon(request.workerDeposit)}
                label="Worker bond"
                tone="info"
                size="md"
              />
            </div>
          </Card>

          <Card>
            <h2 className="text-h3 font-extrabold text-ink">Participants</h2>
            <dl className="mt-4 space-y-3 text-body">
              <div className="flex items-center justify-between">
                <dt className="font-semibold text-ink-muted">Requester</dt>
                <dd className="font-mono text-ink">{truncateAddress(request.requester)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-semibold text-ink-muted">Worker</dt>
                <dd className="font-mono text-ink">
                  {request.worker === zeroAddress ? "—" : truncateAddress(request.worker)}
                </dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h2 className="text-h3 font-extrabold text-ink">Timing</h2>
            <dl className="mt-4 space-y-3 text-body">
              <div className="flex items-center justify-between">
                <dt className="font-semibold text-ink-muted">Accept by</dt>
                <dd className="text-ink">{formatDeadline(request.acceptanceDeadline)}</dd>
              </div>
              {request.status !== RequestStatus.Open && (
                <div className="flex items-center justify-between">
                  <dt className="font-semibold text-ink-muted">Complete by</dt>
                  <dd className="text-ink">{formatDeadline(request.completionDeadline)}</dd>
                </div>
              )}
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
