"use client";

import { useCallback, useState } from "react";
import { useWriteContract, usePublicClient, useChainId } from "wagmi";
import type { WriteContractParameters } from "viem";

export type TxPhase = "idle" | "wallet" | "confirming" | "success" | "error";

export function useTxFlow() {
  const [phase, setPhase] = useState<TxPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [hash, setHash] = useState<`0x${string}` | undefined>();
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();
  const chainId = useChainId();

  const execute = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async (params: any) => {
      setError(null);
      setHash(undefined);
      setPhase("wallet");
      try {
        const txHash = await writeContractAsync(params as WriteContractParameters);
        setHash(txHash);
        setPhase("confirming");
        const receipt = await publicClient?.waitForTransactionReceipt({ hash: txHash });
        if (receipt?.status === "reverted") {
          throw new Error("Transaction reverted onchain");
        }
        setPhase("success");
        return receipt;
      } catch (err) {
        setPhase("error");
        const message =
          err instanceof Error
            ? err.message.split("\n")[0].slice(0, 200)
            : "Transaction failed";
        setError(message);
        throw err;
      }
    },
    [writeContractAsync, publicClient],
  );

  const reset = useCallback(() => {
    setPhase("idle");
    setError(null);
    setHash(undefined);
  }, []);

  return { phase, error, hash, chainId, execute, reset };
}
