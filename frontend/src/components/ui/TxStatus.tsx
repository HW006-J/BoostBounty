"use client";

import { useState } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { explorerTxUrl, truncateHash } from "@/lib/explorer";
import type { TxPhase } from "@/hooks/useTxFlow";

const PHASE_COPY: Record<Exclude<TxPhase, "idle" | "success" | "error">, string> = {
  wallet: "Waiting for wallet…",
  confirming: "Confirming on Monad…",
};

interface TxStatusProps {
  phase: TxPhase;
  hash?: string;
  chainId?: number;
  contractAddress?: string;
  error?: string | null;
}

export function TxStatus({ phase, hash, chainId, contractAddress, error }: TxStatusProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (phase === "idle") return null;

  return (
    <div className="mt-3 flex flex-col gap-2">
      {(phase === "wallet" || phase === "confirming") && (
        <div className="flex items-center gap-2 text-body font-semibold text-info-700">
          <Spinner className="h-4 w-4" />
          {PHASE_COPY[phase]}
        </div>
      )}

      {phase === "success" && (
        <div className="flex items-center gap-2 text-body font-extrabold text-success-700">
          <span aria-hidden="true">✓</span> Locked on Monad
        </div>
      )}

      {phase === "error" && (
        <div className="text-body font-semibold text-danger-600">
          {error ?? "Something went wrong. Please try again."}
        </div>
      )}

      {hash && (
        <div>
          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            className="text-caption font-bold text-brand-700 underline decoration-brand-300 decoration-2 underline-offset-2 hover:text-brand-800"
          >
            {detailsOpen ? "Hide onchain details" : "Onchain details"}
          </button>
          {detailsOpen && (
            <dl className="mt-2 space-y-1 rounded-md bg-surface-2 p-3 text-caption text-ink-muted">
              <div className="flex justify-between gap-3">
                <dt className="font-semibold">Network</dt>
                <dd>Monad Testnet</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="font-semibold">Tx hash</dt>
                <dd className="font-mono">{truncateHash(hash)}</dd>
              </div>
              {contractAddress && (
                <div className="flex justify-between gap-3">
                  <dt className="font-semibold">Contract</dt>
                  <dd className="font-mono">{truncateHash(contractAddress)}</dd>
                </div>
              )}
              {explorerTxUrl(chainId, hash) && (
                <div className="pt-1">
                  <a
                    href={explorerTxUrl(chainId, hash)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-brand-700 hover:text-brand-800"
                  >
                    View on explorer →
                  </a>
                </div>
              )}
            </dl>
          )}
        </div>
      )}
    </div>
  );
}
