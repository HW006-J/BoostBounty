"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Label, FieldHint } from "@/components/ui/Input";
import { TxStatus } from "@/components/ui/TxStatus";
import { MoveTile } from "@/components/arcade/MoveTile";
import { useTxFlow } from "@/hooks/useTxFlow";
import { contracts } from "@/lib/contracts";
import { parseMon } from "@/lib/format";
import { decodeCreatedId } from "@/lib/decode";
import { MOVES, computeCommitHash, randomSalt, saveCommit } from "@/lib/rpsCommit";

const JOIN_WINDOW_SECONDS = 24 * 60 * 60; // 1 day to find an opponent
const REVEAL_WINDOW_SECONDS = 60 * 60; // 1 hour to reveal after someone joins

export function CreateMatchCard() {
  const router = useRouter();
  const { address, isConnected, chainId } = useAccount();
  const { phase, error, hash, execute } = useTxFlow();

  const [move, setMove] = useState<number | null>(null);
  const [stake, setStake] = useState("");

  const busy = phase === "wallet" || phase === "confirming";
  const canSubmit = isConnected && move !== null && Number(stake) > 0 && Boolean(contracts.rockPaperScissors.address);

  async function onCreate() {
    if (!contracts.rockPaperScissors.address || move === null || !address) return;

    const salt = randomSalt();
    const commitHash = computeCommitHash(move, salt, address);

    const receipt = await execute({
      address: contracts.rockPaperScissors.address,
      abi: contracts.rockPaperScissors.abi,
      functionName: "createGame",
      args: [commitHash, BigInt(JOIN_WINDOW_SECONDS), BigInt(REVEAL_WINDOW_SECONDS)],
      value: parseMon(stake),
    });

    if (receipt) {
      const id = decodeCreatedId(receipt.logs, contracts.rockPaperScissors.abi, contracts.rockPaperScissors.address, "GameCreated");
      if (id !== undefined) {
        saveCommit(chainId ?? 0, contracts.rockPaperScissors.address, id, move, salt);
        router.push(`/arcade/${id}`);
      }
    }
  }

  return (
    <Card className="border-2 border-warning-200 bg-warning-50/40">
      <h2 className="text-h2 font-extrabold text-ink">Start a match</h2>
      <p className="mt-1 text-body text-ink-muted">Pick your move — it stays hidden until your opponent joins.</p>

      <div className="mt-5 flex gap-3">
        {MOVES.map((m) => (
          <MoveTile key={m.value} value={m.value} selected={move === m.value} onClick={() => setMove(m.value)} />
        ))}
      </div>

      <div className="mt-5 max-w-xs">
        <Label htmlFor="stake">Stake (MON)</Label>
        <Input id="stake" type="number" min="0" step="0.0001" placeholder="1" value={stake} onChange={(e) => setStake(e.target.value)} />
        <FieldHint>Your opponent matches this exactly.</FieldHint>
      </div>

      <Button className="mt-5" size="lg" disabled={!canSubmit} loading={busy} onClick={onCreate}>
        {isConnected ? "Create match & lock stake" : "Connect wallet to play"}
      </Button>

      <TxStatus phase={phase} hash={hash} chainId={chainId} contractAddress={contracts.rockPaperScissors.address} error={error} />
    </Card>
  );
}
