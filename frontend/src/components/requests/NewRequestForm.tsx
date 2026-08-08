"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Label, Select, Textarea, FieldHint } from "@/components/ui/Input";
import { TxStatus } from "@/components/ui/TxStatus";
import { useTxFlow } from "@/hooks/useTxFlow";
import { contracts } from "@/lib/contracts";
import { parseMon } from "@/lib/format";
import { DEADLINE_OPTIONS, WINDOW_OPTIONS } from "@/lib/durations";
import { decodeCreatedId } from "@/lib/decode";

const PLATFORMS = ["PC", "PS5", "PS4", "Xbox Series X|S", "Xbox One", "Nintendo Switch", "Mobile", "Other"];

export function NewRequestForm() {
  const router = useRouter();
  const { isConnected } = useAccount();
  const { phase, error, hash, chainId, execute } = useTxFlow();

  const [game, setGame] = useState("");
  const [platform, setPlatform] = useState(PLATFORMS[0]);
  const [taskTitle, setTaskTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reward, setReward] = useState("");
  const [deposit, setDeposit] = useState("");
  const [acceptanceWindow, setAcceptanceWindow] = useState(DEADLINE_OPTIONS[2].seconds);
  const [completionWindow, setCompletionWindow] = useState(WINDOW_OPTIONS[2].seconds);
  const [accountAccessRequired, setAccountAccessRequired] = useState(false);
  const [accessUsername, setAccessUsername] = useState("");
  const [accessPassword, setAccessPassword] = useState("");

  const canSubmit =
    isConnected &&
    game.trim().length > 0 &&
    taskTitle.trim().length > 0 &&
    Number(reward) > 0 &&
    Number(deposit) >= 0 &&
    Boolean(contracts.gamingRequestEscrow.address) &&
    (!accountAccessRequired || (accessUsername.trim().length > 0 && accessPassword.length > 0));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!contracts.gamingRequestEscrow.address) return;

    const acceptanceDeadline = BigInt(Math.floor(Date.now() / 1000) + acceptanceWindow);

    const receipt = await execute({
      address: contracts.gamingRequestEscrow.address,
      abi: contracts.gamingRequestEscrow.abi,
      functionName: "createRequest",
      args: [
        game.trim(),
        platform,
        taskTitle.trim(),
        description.trim(),
        parseMon(deposit || "0"),
        acceptanceDeadline,
        BigInt(completionWindow),
        accountAccessRequired,
      ],
      value: parseMon(reward),
    });

    if (receipt) {
      const id = decodeCreatedId(
        receipt.logs,
        contracts.gamingRequestEscrow.abi,
        contracts.gamingRequestEscrow.address,
        "RequestCreated",
      );

      if (id !== undefined && accountAccessRequired) {
        // Hackathon-demo only: private/offchain credentials, saved server-side — never
        // sent as calldata, never in a contract event.
        try {
          await fetch("/api/demo/credentials", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              requestId: id,
              game: game.trim(),
              task: taskTitle.trim(),
              username: accessUsername.trim(),
              password: accessPassword,
            }),
          });
        } catch {
          // Non-fatal for the demo — the bounty itself is already posted onchain.
        }
      }

      if (id !== undefined) router.push(`/requests/${id}`);
      else router.push("/requests");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      <Card>
        <h2 className="text-h2 font-extrabold text-ink">Task details</h2>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="game">Game</Label>
            <Input
              id="game"
              placeholder="GTA 6"
              value={game}
              onChange={(e) => setGame(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="platform">Platform</Label>
            <Select id="platform" value={platform} onChange={(e) => setPlatform(e.target.value)}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="mt-5">
          <Label htmlFor="taskTitle">Task title</Label>
          <Input
            id="taskTitle"
            placeholder="Gain 10 levels"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            required
          />
        </div>
        <div className="mt-5">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            placeholder="Details the worker needs — objectives, playstyle, anything to avoid."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
      </Card>

      <Card>
        <h2 className="text-h2 font-extrabold text-ink">Stakes</h2>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="reward">Reward (MON)</Label>
            <Input
              id="reward"
              type="number"
              min="0"
              step="0.0001"
              placeholder="10"
              value={reward}
              onChange={(e) => setReward(e.target.value)}
              required
            />
            <FieldHint>Escrowed onchain the moment you post this bounty.</FieldHint>
          </div>
          <div>
            <Label htmlFor="deposit">Worker security deposit (MON)</Label>
            <Input
              id="deposit"
              type="number"
              min="0"
              step="0.0001"
              placeholder="10"
              value={deposit}
              onChange={(e) => setDeposit(e.target.value)}
              required
            />
            <FieldHint>Refunded to the worker when you approve their work.</FieldHint>
          </div>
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
            <FieldHint>If nobody accepts in time, you can reclaim your reward.</FieldHint>
          </div>
          <div>
            <Label htmlFor="completionWindow">Time to complete</Label>
            <Select
              id="completionWindow"
              value={completionWindow}
              onChange={(e) => setCompletionWindow(Number(e.target.value))}
            >
              {WINDOW_OPTIONS.map((o) => (
                <option key={o.seconds} value={o.seconds}>
                  {o.label}
                </option>
              ))}
            </Select>
            <FieldHint>Starts once a worker accepts the bounty.</FieldHint>
          </div>
        </div>

        <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-md border border-border bg-surface-2 p-4">
          <input
            type="checkbox"
            checked={accountAccessRequired}
            onChange={(e) => setAccountAccessRequired(e.target.checked)}
            className="mt-1 h-5 w-5 accent-brand-600"
          />
          <span>
            <span className="block text-body font-bold text-ink">Account access required</span>
            <span className="mt-0.5 block text-caption text-ink-muted">
              Private account access required after acceptance. Credentials are never stored
              onchain — you&apos;ll coordinate access privately with your worker.
            </span>
          </span>
        </label>

        {accountAccessRequired && (
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="accessUsername">Game username</Label>
              <Input
                id="accessUsername"
                autoComplete="off"
                placeholder="shared_account"
                value={accessUsername}
                onChange={(e) => setAccessUsername(e.target.value)}
                required={accountAccessRequired}
              />
            </div>
            <div>
              <Label htmlFor="accessPassword">Game password</Label>
              <Input
                id="accessPassword"
                type="password"
                autoComplete="off"
                placeholder="••••••••"
                value={accessPassword}
                onChange={(e) => setAccessPassword(e.target.value)}
                required={accountAccessRequired}
              />
              <FieldHint>
                Stored only in local server-side demo storage — not onchain, not
                NEXT_PUBLIC_. Hackathon prototype, not production-secure.
              </FieldHint>
            </div>
          </div>
        )}
      </Card>

      <div>
        <Button type="submit" size="lg" fullWidth disabled={!canSubmit} loading={phase === "wallet" || phase === "confirming"}>
          {isConnected ? "Post bounty & lock reward" : "Connect wallet to post"}
        </Button>
        <TxStatus
          phase={phase}
          hash={hash}
          chainId={chainId}
          contractAddress={contracts.gamingRequestEscrow.address}
          error={error}
        />
      </div>
    </form>
  );
}
