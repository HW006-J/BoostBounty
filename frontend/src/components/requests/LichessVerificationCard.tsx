"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { formatRelativeTime } from "@/lib/format";
import { encodeLichessEvidence, formatSpeed, formatTimeControl, type VerifiedWin } from "@/lib/lichess";

const USED_GAMES_KEY = "boostbounty:lichess:usedGameIds";

function readUsedGameIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(USED_GAMES_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function markGameUsed(gameId: string) {
  if (typeof window === "undefined") return;
  const ids = readUsedGameIds();
  if (ids.includes(gameId)) return;
  window.localStorage.setItem(USED_GAMES_KEY, JSON.stringify([...ids, gameId]));
}

type CheckState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "verified"; win: VerifiedWin }
  | { status: "not-found" }
  | { status: "error"; message: string };

export function LichessVerificationCard({
  acceptedAtMs,
  busy,
  onSubmit,
}: {
  acceptedAtMs: number;
  busy: boolean;
  onSubmit: (evidenceURI: string) => void | Promise<void>;
}) {
  const [username, setUsername] = useState("");
  const [state, setState] = useState<CheckState>({ status: "idle" });

  async function checkGames() {
    const trimmed = username.trim();
    if (!trimmed) return;
    setState({ status: "checking" });
    try {
      const res = await fetch("/api/lichess/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: trimmed,
          sinceMs: acceptedAtMs,
          excludeGameIds: readUsedGameIds(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setState({ status: "error", message: data.error ?? "Verification failed." });
        return;
      }
      setState(data.verified ? { status: "verified", win: data.win as VerifiedWin } : { status: "not-found" });
    } catch {
      setState({ status: "error", message: "Could not reach BoostBounty's verification service." });
    }
  }

  async function submit() {
    if (state.status !== "verified") return;
    await onSubmit(encodeLichessEvidence(state.win));
    markGameUsed(state.win.gameId);
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="text-2xl" aria-hidden="true">
          ♟️
        </span>
        <h2 className="text-h3 font-extrabold text-ink">Lichess verification</h2>
      </div>
      <p className="mt-1 text-caption text-ink-muted">
        Enter the public Lichess username you played on — we&apos;ll check the real Lichess API
        for a completed win since you accepted this bounty.
      </p>

      <div className="mt-4">
        <Label htmlFor="lichess-username">Username</Label>
        <Input
          id="lichess-username"
          placeholder="DrNykterstein"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={state.status === "checking"}
        />
        <Button
          className="mt-3"
          fullWidth
          onClick={checkGames}
          disabled={state.status === "checking" || username.trim().length === 0}
          loading={state.status === "checking"}
        >
          {state.status === "checking" ? "Checking Lichess…" : "Check my games"}
        </Button>
      </div>

      {state.status === "not-found" && (
        <p className="mt-4 text-body font-semibold text-ink-muted">
          No winning game found since you accepted this bounty.
        </p>
      )}

      {state.status === "error" && <p className="mt-4 text-body font-semibold text-danger-600">{state.message}</p>}

      {state.status === "verified" && (
        <div className="mt-5 rounded-xl border-2 border-success-200 bg-success-50 p-5">
          <div className="flex items-center gap-2">
            <span className="text-xl text-success-700" aria-hidden="true">
              ✓
            </span>
            <span className="text-caption font-extrabold uppercase tracking-wide text-success-700">
              Verified by Lichess
            </span>
          </div>
          <p className="mt-3 text-h3 font-extrabold text-ink">You beat {state.win.opponent}</p>
          <p className="mt-1 text-body font-semibold text-ink-muted">
            {formatSpeed(state.win)}
            {formatTimeControl(state.win) ? ` • ${formatTimeControl(state.win)}` : ""}
            {" • Finished "}
            {formatRelativeTime(state.win.endedAt)}
          </p>
          <a
            href={state.win.url}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 text-body font-extrabold text-brand-700 hover:text-brand-800"
          >
            View game ↗
          </a>
          <Button className="mt-5" variant="success" fullWidth disabled={busy} loading={busy} onClick={submit}>
            Submit verified result
          </Button>
        </div>
      )}
    </div>
  );
}
