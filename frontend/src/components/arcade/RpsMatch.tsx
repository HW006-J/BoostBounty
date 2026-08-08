"use client";

import { useState } from "react";
import Link from "next/link";
import { zeroAddress, type Hex } from "viem";
import { useAccount } from "wagmi";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { RewardDisplay } from "@/components/ui/RewardDisplay";
import { ProgressFlow } from "@/components/ui/ProgressFlow";
import { TxStatus } from "@/components/ui/TxStatus";
import { Celebration } from "@/components/ui/Celebration";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Label, Select } from "@/components/ui/Input";
import { MoveTile, MoveBadge } from "@/components/arcade/MoveTile";
import { useRpsGame } from "@/hooks/useRpsGames";
import { useHasMounted } from "@/hooks/useHasMounted";
import { useTxFlow } from "@/hooks/useTxFlow";
import { contracts } from "@/lib/contracts";
import { formatMon, truncateAddress, formatDeadline, isPast } from "@/lib/format";
import { RpsStatus, rpsStatusMeta, rpsStepIndex, rpsSteps } from "@/lib/status";
import { MOVES, loadCommit } from "@/lib/rpsCommit";

export function RpsMatch({ id }: { id: number }) {
  const { address, chainId } = useAccount();
  const { game, refetch } = useRpsGame(id);
  const { phase, error, hash, execute, reset } = useTxFlow();
  const [joinMove, setJoinMove] = useState<number | null>(null);
  const [manualMove, setManualMove] = useState<number>(MOVES[0].value);
  const [manualSalt, setManualSalt] = useState("");
  const [manualOverride, setManualOverride] = useState(false);
  const mounted = useHasMounted();

  const contractAddress = contracts.rockPaperScissors.address;
  const stored = mounted && contractAddress && chainId ? loadCommit(chainId, contractAddress, id) : null;
  const useManual = manualOverride || !stored;

  if (!game || game.creator === zeroAddress) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          icon="🔍"
          title="Match not found"
          description="This match doesn't exist, or hasn't loaded from the chain yet."
          action={
            <Link href="/arcade">
              <Button variant="secondary">Back to arcade</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const meta = rpsStatusMeta(game.status);
  const stepIndex = rpsStepIndex(game.status);
  const interrupted = game.status === RpsStatus.Cancelled ? { label: "Cancelled" } : null;

  const isCreator = Boolean(address && address.toLowerCase() === game.creator.toLowerCase());
  const isOpponent = Boolean(address && game.opponent !== zeroAddress && address.toLowerCase() === game.opponent.toLowerCase());
  const busy = phase === "wallet" || phase === "confirming";

  const contractCall = { address: contractAddress, abi: contracts.rockPaperScissors.abi } as const;

  async function run(fn: () => Promise<unknown>) {
    try {
      await fn();
      await refetch();
      setTimeout(reset, 2500);
    } catch {
      // surfaced via TxStatus
    }
  }

  const isFinal = game.status === RpsStatus.Resolved || game.status === RpsStatus.TimedOut;
  const finalWinner = isFinal ? game.winner : undefined;
  const isTie = game.status === RpsStatus.Resolved && game.winner === zeroAddress;
  const iWon = Boolean(finalWinner && finalWinner !== zeroAddress && address && address.toLowerCase() === finalWinner.toLowerCase());

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link href="/arcade" className="text-caption font-bold text-brand-700 hover:text-brand-800">
        ← Arcade
      </Link>

      <div className="mt-3">
        <div className="flex items-center gap-2">
          <Badge tone="warning">Rock Paper Scissors</Badge>
          <Badge tone={meta.tone}>{meta.label}</Badge>
        </div>
        <h1 className="mt-3 text-display font-black text-ink">Match #{id}</h1>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <ProgressFlow steps={rpsSteps} activeIndex={stepIndex} interrupted={interrupted} />
          </Card>

          {iWon && <Celebration title="🏆 You won the match" amount={formatMon(game.stake * 2n)} />}
          {isTie && (
            <Card className="border-info-200 bg-info-50 text-center">
              <p className="text-h3 font-extrabold text-info-700">🤝 It&apos;s a tie</p>
              <p className="mt-1 text-body text-info-700">Both stakes were refunded.</p>
            </Card>
          )}

          {isFinal && (
            <Card>
              <div className="flex items-center justify-center gap-8">
                <MoveBadge move={game.revealedCreatorMove} />
                <span className="text-h2 font-black text-ink-faint">VS</span>
                <MoveBadge move={game.opponentMove} />
              </div>
            </Card>
          )}

          <Card>
            <h2 className="text-h3 font-extrabold text-ink">Actions</h2>
            <div className="mt-4 space-y-4">
              {game.status === RpsStatus.WaitingForOpponent && isCreator && (
                <Button
                  variant="danger"
                  disabled={busy}
                  loading={busy}
                  onClick={() => run(() => execute({ ...contractCall, functionName: "cancelGame", args: [BigInt(id)] }))}
                >
                  Cancel match
                </Button>
              )}

              {game.status === RpsStatus.WaitingForOpponent && !isCreator && (
                <div>
                  <div className="flex gap-3">
                    {MOVES.map((m) => (
                      <MoveTile key={m.value} value={m.value} selected={joinMove === m.value} onClick={() => setJoinMove(m.value)} />
                    ))}
                  </div>
                  <Button
                    className="mt-4"
                    disabled={busy || joinMove === null || !address}
                    loading={busy}
                    onClick={() =>
                      run(() =>
                        execute({
                          ...contractCall,
                          functionName: "joinGame",
                          args: [BigInt(id), joinMove as number],
                          value: game.stake,
                        }),
                      )
                    }
                  >
                    {address ? `Join match — lock ${formatMon(game.stake)} MON` : "Connect wallet to play"}
                  </Button>
                </div>
              )}

              {game.status === RpsStatus.WaitingForReveal && isCreator && (
                <div>
                  {!useManual && stored ? (
                    <div>
                      <p className="text-body text-ink-muted">
                        Your move is saved from when you created this match. Reveal it to settle the game.
                      </p>
                      <Button
                        className="mt-3"
                        disabled={busy}
                        loading={busy}
                        onClick={() =>
                          run(() =>
                            execute({
                              ...contractCall,
                              functionName: "revealMove",
                              args: [BigInt(id), stored.move, stored.salt],
                            }),
                          )
                        }
                      >
                        Reveal move
                      </Button>
                      <button
                        type="button"
                        onClick={() => setManualOverride(true)}
                        className="mt-2 block text-caption font-bold text-brand-700 underline"
                      >
                        Enter move manually instead
                      </button>
                    </div>
                  ) : (
                    <div>
                      <p className="text-body text-ink-muted">
                        We couldn&apos;t find your saved move on this device. Enter it manually to reveal.
                      </p>
                      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <Label htmlFor="manualMove">Your move</Label>
                          <Select id="manualMove" value={manualMove} onChange={(e) => setManualMove(Number(e.target.value))}>
                            {MOVES.map((m) => (
                              <option key={m.value} value={m.value}>
                                {m.icon} {m.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <div>
                          <Label htmlFor="manualSalt">Salt</Label>
                          <Input id="manualSalt" placeholder="0x…" value={manualSalt} onChange={(e) => setManualSalt(e.target.value)} />
                        </div>
                      </div>
                      <Button
                        className="mt-3"
                        disabled={busy || !manualSalt.startsWith("0x")}
                        loading={busy}
                        onClick={() =>
                          run(() =>
                            execute({
                              ...contractCall,
                              functionName: "revealMove",
                              args: [BigInt(id), manualMove, manualSalt as Hex],
                            }),
                          )
                        }
                      >
                        Reveal move
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {game.status === RpsStatus.WaitingForReveal && isOpponent && !isPast(game.revealDeadline) && (
                <p className="text-body text-ink-muted">Waiting for the creator to reveal their move…</p>
              )}

              {game.status === RpsStatus.WaitingForReveal && isOpponent && isPast(game.revealDeadline) && (
                <Button
                  disabled={busy}
                  loading={busy}
                  onClick={() => run(() => execute({ ...contractCall, functionName: "claimRevealTimeout", args: [BigInt(id)] }))}
                >
                  Creator missed the reveal — claim pot
                </Button>
              )}

              {game.status === RpsStatus.WaitingForReveal && !isCreator && !isOpponent && (
                <p className="text-body text-ink-muted">Waiting for the creator to reveal their move…</p>
              )}

              {game.status === RpsStatus.Cancelled && <p className="text-body text-ink-muted">Cancelled — stake refunded to the creator.</p>}

              {game.status === RpsStatus.TimedOut && (
                <p className="text-body text-ink-muted">
                  Creator missed the reveal window — {truncateAddress(game.winner)} claimed the pot.
                </p>
              )}

              <TxStatus phase={phase} hash={hash} chainId={chainId} contractAddress={contractAddress} error={error} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <RewardDisplay amount={formatMon(game.stake * 2n)} label="Total pot" />
            <div className="mt-6 border-t border-border pt-4">
              <RewardDisplay amount={formatMon(game.stake)} label="Stake each" tone="info" size="md" />
            </div>
          </Card>

          <Card>
            <h2 className="text-h3 font-extrabold text-ink">Players</h2>
            <dl className="mt-4 space-y-3 text-body">
              <div className="flex items-center justify-between">
                <dt className="font-semibold text-ink-muted">Creator</dt>
                <dd className="font-mono text-ink">{truncateAddress(game.creator)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-semibold text-ink-muted">Opponent</dt>
                <dd className="font-mono text-ink">{game.opponent === zeroAddress ? "—" : truncateAddress(game.opponent)}</dd>
              </div>
            </dl>
          </Card>

          {game.status !== RpsStatus.WaitingForOpponent && (
            <Card>
              <h2 className="text-h3 font-extrabold text-ink">Timing</h2>
              <dl className="mt-4 space-y-3 text-body">
                <div className="flex items-center justify-between">
                  <dt className="font-semibold text-ink-muted">Reveal by</dt>
                  <dd className="text-ink">{formatDeadline(game.revealDeadline)}</dd>
                </div>
              </dl>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
