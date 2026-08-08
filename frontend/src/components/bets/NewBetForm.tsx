"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Label, Select, FieldHint } from "@/components/ui/Input";
import { TxStatus } from "@/components/ui/TxStatus";
import { useTxFlow } from "@/hooks/useTxFlow";
import { contracts } from "@/lib/contracts";
import { parseMon } from "@/lib/format";
import { DEADLINE_OPTIONS, WINDOW_OPTIONS } from "@/lib/durations";
import { decodeCreatedId } from "@/lib/decode";

export function NewBetForm() {
  const router = useRouter();
  const { isConnected } = useAccount();
  const { phase, error, hash, chainId, execute } = useTxFlow();

  const [challenge, setChallenge] = useState("");
  const [stake, setStake] = useState("");
  const [acceptanceWindow, setAcceptanceWindow] = useState(DEADLINE_OPTIONS[2].seconds);
  const [resultWindow, setResultWindow] = useState(WINDOW_OPTIONS[2].seconds);

  const canSubmit =
    isConnected && challenge.trim().length > 0 && Number(stake) > 0 && Boolean(contracts.friendBetEscrow.address);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!contracts.friendBetEscrow.address) return;

    const acceptanceDeadline = BigInt(Math.floor(Date.now() / 1000) + acceptanceWindow);

    const receipt = await execute({
      address: contracts.friendBetEscrow.address,
      abi: contracts.friendBetEscrow.abi,
      functionName: "createBet",
      args: [challenge.trim(), acceptanceDeadline, BigInt(resultWindow)],
      value: parseMon(stake),
    });

    if (receipt) {
      const id = decodeCreatedId(receipt.logs, contracts.friendBetEscrow.abi, contracts.friendBetEscrow.address, "BetCreated");
      router.push(id !== undefined ? `/bets/${id}` : "/bets");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      <Card>
        <h2 className="text-h2 font-extrabold text-ink">The challenge</h2>
        <div className="mt-5">
          <Label htmlFor="challenge">What&apos;s the bet?</Label>
          <Input
            id="challenge"
            placeholder="You won't run 2km today"
            value={challenge}
            onChange={(e) => setChallenge(e.target.value)}
            required
          />
        </div>
      </Card>

      <Card>
        <h2 className="text-h2 font-extrabold text-ink">Stake</h2>
        <div className="mt-5">
          <Label htmlFor="stake">Your stake (MON)</Label>
          <Input
            id="stake"
            type="number"
            min="0"
            step="0.0001"
            placeholder="5"
            value={stake}
            onChange={(e) => setStake(e.target.value)}
            required
          />
          <FieldHint>Your opponent matches this exactly — winner takes both.</FieldHint>
        </div>
      </Card>

      <Card>
        <h2 className="text-h2 font-extrabold text-ink">Timing</h2>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="acceptanceWindow">Accept within</Label>
            <Select
              id="acceptanceWindow"
              value={acceptanceWindow}
              onChange={(e) => setAcceptanceWindow(Number(e.target.value))}
            >
              {DEADLINE_OPTIONS.map((o) => (
                <option key={o.seconds} value={o.seconds}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="resultWindow">Time to settle</Label>
            <Select id="resultWindow" value={resultWindow} onChange={(e) => setResultWindow(Number(e.target.value))}>
              {WINDOW_OPTIONS.map((o) => (
                <option key={o.seconds} value={o.seconds}>
                  {o.label}
                </option>
              ))}
            </Select>
            <FieldHint>If no result is submitted in time, both stakes are refunded.</FieldHint>
          </div>
        </div>
      </Card>

      <div>
        <Button type="submit" size="lg" fullWidth disabled={!canSubmit} loading={phase === "wallet" || phase === "confirming"}>
          {isConnected ? "Create bet & lock stake" : "Connect wallet to create"}
        </Button>
        <TxStatus phase={phase} hash={hash} chainId={chainId} contractAddress={contracts.friendBetEscrow.address} error={error} />
      </div>
    </form>
  );
}
