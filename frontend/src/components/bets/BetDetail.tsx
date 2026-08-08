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
import { useBet } from "@/hooks/useBets";
import { useTxFlow } from "@/hooks/useTxFlow";
import { contracts } from "@/lib/contracts";
import { formatMon, truncateAddress, formatDeadline, isPast } from "@/lib/format";
import { BetStatus, betStatusMeta, betStepIndex, betSteps } from "@/lib/status";

export function BetDetail({ id }: { id: number }) {
  const { address } = useAccount();
  const { bet, refetch } = useBet(id);
  const { phase, error, hash, chainId, execute, reset } = useTxFlow();
  const [evidence, setEvidence] = useState("");
  const [pickedWinner, setPickedWinner] = useState<"self" | "opponent" | null>(null);

  const { data: arbiter } = useReadContract({
    address: contracts.friendBetEscrow.address,
    abi: contracts.friendBetEscrow.abi,
    functionName: "arbiter",
    query: { enabled: Boolean(contracts.friendBetEscrow.address) },
  });

  if (!bet || bet.creator === zeroAddress) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          icon="🔍"
          title="Bet not found"
          description="This bet doesn't exist, or hasn't loaded from the chain yet."
          action={
            <Link href="/bets">
              <Button variant="secondary">Back to bets</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const meta = betStatusMeta(bet.status);
  const stepIndex = betStepIndex(bet.status);
  const interrupted =
    bet.status === BetStatus.Disputed
      ? { label: "Disputed" }
      : bet.status === BetStatus.Cancelled || bet.status === BetStatus.Reclaimed
        ? { label: meta.label }
        : null;

  const isCreator = Boolean(address && address.toLowerCase() === bet.creator.toLowerCase());
  const isOpponent = Boolean(address && bet.opponent !== zeroAddress && address.toLowerCase() === bet.opponent.toLowerCase());
  const isParticipant = isCreator || isOpponent;
  const isSubmitter = Boolean(address && address.toLowerCase() === bet.resultSubmitter.toLowerCase());
  const isArbiter = Boolean(address && arbiter && address.toLowerCase() === (arbiter as string).toLowerCase());
  const busy = phase === "wallet" || phase === "confirming";
  const hasOpponent = bet.opponent !== zeroAddress;

  const contractCall = {
    address: contracts.friendBetEscrow.address,
    abi: contracts.friendBetEscrow.abi,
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

  const iWon =
    (bet.status === BetStatus.Confirmed || bet.status === BetStatus.Resolved) &&
    Boolean(address && address.toLowerCase() === bet.claimedWinner.toLowerCase());

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link href="/bets" className="text-caption font-bold text-brand-700 hover:text-brand-800">
        ← All bets
      </Link>

      <div className="mt-3">
        <div className="flex items-center gap-2">
          <Badge tone="brand">Friend bet</Badge>
          <Badge tone={meta.tone}>{meta.label}</Badge>
        </div>
        <h1 className="mt-3 text-display font-black text-ink">{bet.challenge}</h1>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <ProgressFlow steps={betSteps} activeIndex={stepIndex} interrupted={interrupted} />
          </Card>

          {iWon && <Celebration title="🏆 You won the bet" amount={formatMon(bet.stake * 2n)} />}

          {bet.evidenceURI && (
            <Card>
              <h2 className="text-h3 font-extrabold text-ink">Result claimed</h2>
              <p className="mt-2 text-body text-ink-muted">
                <span className="font-bold text-ink">{truncateAddress(bet.claimedWinner)}</span> was claimed as the
                winner by {truncateAddress(bet.resultSubmitter)}.
              </p>
              <p className="mt-2 whitespace-pre-wrap break-words text-body text-ink-muted">{bet.evidenceURI}</p>
            </Card>
          )}

          <Card>
            <h2 className="text-h3 font-extrabold text-ink">Actions</h2>
            <div className="mt-4 space-y-4">
              {bet.status === BetStatus.Open && isCreator && !isPast(bet.acceptanceDeadline) && (
                <Button
                  variant="danger"
                  disabled={busy}
                  loading={busy}
                  onClick={() => run(() => execute({ ...contractCall, functionName: "cancelBet", args: [BigInt(id)] }))}
                >
                  Cancel bet
                </Button>
              )}

              {bet.status === BetStatus.Open && isCreator && isPast(bet.acceptanceDeadline) && (
                <Button
                  disabled={busy}
                  loading={busy}
                  onClick={() =>
                    run(() => execute({ ...contractCall, functionName: "reclaimExpiredAcceptance", args: [BigInt(id)] }))
                  }
                >
                  Reclaim stake
                </Button>
              )}

              {bet.status === BetStatus.Open && !isCreator && (
                <Button
                  disabled={busy || !address}
                  loading={busy}
                  onClick={() =>
                    run(() =>
                      execute({ ...contractCall, functionName: "acceptBet", args: [BigInt(id)], value: bet.stake }),
                    )
                  }
                >
                  {address ? `Accept challenge — lock ${formatMon(bet.stake)} MON` : "Connect wallet to accept"}
                </Button>
              )}

              {bet.status === BetStatus.Accepted && isParticipant && !isPast(bet.resultDeadline) && (
                <div>
                  <Label>Who won?</Label>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setPickedWinner("self")}
                      className={`flex-1 rounded-lg border-2 px-4 py-3 text-body font-bold transition ${
                        pickedWinner === "self" ? "border-brand-600 bg-brand-50 text-brand-700" : "border-border text-ink-muted"
                      }`}
                    >
                      I won
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickedWinner("opponent")}
                      className={`flex-1 rounded-lg border-2 px-4 py-3 text-body font-bold transition ${
                        pickedWinner === "opponent" ? "border-brand-600 bg-brand-50 text-brand-700" : "border-border text-ink-muted"
                      }`}
                    >
                      They won
                    </button>
                  </div>
                  <Label htmlFor="evidence">Evidence</Label>
                  <Textarea
                    id="evidence"
                    placeholder="Link a clip, screenshot, or describe the result…"
                    value={evidence}
                    onChange={(e) => setEvidence(e.target.value)}
                  />
                  <Button
                    className="mt-3"
                    disabled={busy || !pickedWinner || evidence.trim().length === 0}
                    loading={busy}
                    onClick={() => {
                      const winnerAddr =
                        pickedWinner === "self" ? (address as `0x${string}`) : isCreator ? bet.opponent : bet.creator;
                      run(() =>
                        execute({
                          ...contractCall,
                          functionName: "submitResult",
                          args: [BigInt(id), winnerAddr, evidence.trim()],
                        }),
                      );
                    }}
                  >
                    Submit result
                  </Button>
                </div>
              )}

              {bet.status === BetStatus.Accepted && isParticipant && isPast(bet.resultDeadline) && (
                <Button
                  disabled={busy}
                  loading={busy}
                  onClick={() =>
                    run(() => execute({ ...contractCall, functionName: "reclaimAfterResultTimeout", args: [BigInt(id)] }))
                  }
                >
                  No result submitted — refund both stakes
                </Button>
              )}

              {bet.status === BetStatus.ResultSubmitted && isParticipant && !isSubmitter && (
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="success"
                    disabled={busy}
                    loading={busy}
                    onClick={() => run(() => execute({ ...contractCall, functionName: "confirmResult", args: [BigInt(id)] }))}
                  >
                    Confirm result
                  </Button>
                  <Button
                    variant="danger"
                    disabled={busy}
                    loading={busy}
                    onClick={() => run(() => execute({ ...contractCall, functionName: "disputeResult", args: [BigInt(id)] }))}
                  >
                    Dispute
                  </Button>
                </div>
              )}

              {bet.status === BetStatus.ResultSubmitted && isSubmitter && (
                <p className="text-body text-ink-muted">Waiting for your opponent to confirm the result.</p>
              )}

              {bet.status === BetStatus.Disputed && isArbiter && (
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="success"
                    disabled={busy}
                    loading={busy}
                    onClick={() =>
                      run(() =>
                        execute({ ...contractCall, functionName: "resolveDispute", args: [BigInt(id), bet.creator] }),
                      )
                    }
                  >
                    Award creator
                  </Button>
                  <Button
                    variant="danger"
                    disabled={busy || !hasOpponent}
                    loading={busy}
                    onClick={() =>
                      run(() =>
                        execute({ ...contractCall, functionName: "resolveDispute", args: [BigInt(id), bet.opponent] }),
                      )
                    }
                  >
                    Award opponent
                  </Button>
                </div>
              )}

              {bet.status === BetStatus.Disputed && !isArbiter && (
                <p className="text-body text-ink-muted">This bet is disputed and being reviewed by the arbiter.</p>
              )}

              {(bet.status === BetStatus.Confirmed ||
                bet.status === BetStatus.Resolved ||
                bet.status === BetStatus.Cancelled ||
                bet.status === BetStatus.Reclaimed) && (
                <p className="text-body text-ink-muted">
                  {bet.status === BetStatus.Confirmed &&
                    `Pot paid to ${truncateAddress(bet.claimedWinner)}.`}
                  {bet.status === BetStatus.Resolved && `Resolved by the arbiter — pot paid to ${truncateAddress(bet.claimedWinner)}.`}
                  {bet.status === BetStatus.Cancelled && "Cancelled — stake refunded to the creator."}
                  {bet.status === BetStatus.Reclaimed && "Reclaimed — stakes refunded."}
                </p>
              )}

              <TxStatus phase={phase} hash={hash} chainId={chainId} contractAddress={contracts.friendBetEscrow.address} error={error} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <RewardDisplay
              amount={formatMon(hasOpponent ? bet.stake * 2n : bet.stake)}
              label={hasOpponent ? "Total pot" : "Stake"}
            />
            <div className="mt-6 border-t border-border pt-4">
              <RewardDisplay amount={formatMon(bet.stake)} label="Stake each" tone="info" size="md" />
            </div>
          </Card>

          <Card>
            <h2 className="text-h3 font-extrabold text-ink">Participants</h2>
            <dl className="mt-4 space-y-3 text-body">
              <div className="flex items-center justify-between">
                <dt className="font-semibold text-ink-muted">Creator</dt>
                <dd className="font-mono text-ink">{truncateAddress(bet.creator)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-semibold text-ink-muted">Opponent</dt>
                <dd className="font-mono text-ink">{hasOpponent ? truncateAddress(bet.opponent) : "—"}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h2 className="text-h3 font-extrabold text-ink">Timing</h2>
            <dl className="mt-4 space-y-3 text-body">
              <div className="flex items-center justify-between">
                <dt className="font-semibold text-ink-muted">Accept by</dt>
                <dd className="text-ink">{formatDeadline(bet.acceptanceDeadline)}</dd>
              </div>
              {bet.status !== BetStatus.Open && (
                <div className="flex items-center justify-between">
                  <dt className="font-semibold text-ink-muted">Settle by</dt>
                  <dd className="text-ink">{formatDeadline(bet.resultDeadline)}</dd>
                </div>
              )}
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
