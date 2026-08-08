"use client";

import { useReadContract, useReadContracts } from "wagmi";
import type { Address } from "viem";
import { contracts, isDeployed } from "@/lib/contracts";

export interface BetData {
  id: number;
  creator: Address;
  opponent: Address;
  stake: bigint;
  acceptanceDeadline: bigint;
  resultWindow: bigint;
  resultDeadline: bigint;
  status: number;
  resultSubmitter: Address;
  claimedWinner: Address;
  challenge: string;
  evidenceURI: string;
}

const POLL_MS = 6000;

export function useBets() {
  const countQuery = useReadContract({
    address: contracts.friendBetEscrow.address,
    abi: contracts.friendBetEscrow.abi,
    functionName: "betCount",
    query: { enabled: isDeployed.friendBetEscrow, refetchInterval: POLL_MS },
  });

  const count = countQuery.data ? Number(countQuery.data) : 0;
  const ids = Array.from({ length: count }, (_, i) => i);

  const itemsQuery = useReadContracts({
    contracts: ids.map((id) => ({
      address: contracts.friendBetEscrow.address,
      abi: contracts.friendBetEscrow.abi,
      functionName: "getBet",
      args: [BigInt(id)],
    })),
    query: { enabled: ids.length > 0, refetchInterval: POLL_MS },
  });

  const bets: BetData[] = ids
    .map((id, i) => {
      const result = itemsQuery.data?.[i];
      if (!result || result.status !== "success") return null;
      return { id, ...(result.result as Omit<BetData, "id">) };
    })
    .filter((b): b is BetData => b !== null)
    .reverse();

  return {
    bets,
    isLoading: countQuery.isLoading || (ids.length > 0 && itemsQuery.isLoading),
    refetch: () => {
      countQuery.refetch();
      itemsQuery.refetch();
    },
  };
}

export function useBet(id: number) {
  const query = useReadContract({
    address: contracts.friendBetEscrow.address,
    abi: contracts.friendBetEscrow.abi,
    functionName: "getBet",
    args: [BigInt(id)],
    query: { enabled: isDeployed.friendBetEscrow && id >= 0, refetchInterval: POLL_MS },
  });

  const data = query.data ? ({ id, ...query.data } as BetData) : undefined;

  return { bet: data, isLoading: query.isLoading, refetch: query.refetch };
}
