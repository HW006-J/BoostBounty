"use client";

import { useReadContract, useReadContracts } from "wagmi";
import type { Address } from "viem";
import { contracts, isDeployed } from "@/lib/contracts";

export interface RpsGameData {
  id: number;
  creator: Address;
  opponent: Address;
  stake: bigint;
  commitHash: `0x${string}`;
  opponentMove: number;
  revealedCreatorMove: number;
  status: number;
  joinDeadline: bigint;
  revealWindow: bigint;
  revealDeadline: bigint;
  winner: Address;
}

const POLL_MS = 5000;

export function useRpsGames() {
  const countQuery = useReadContract({
    address: contracts.rockPaperScissors.address,
    abi: contracts.rockPaperScissors.abi,
    functionName: "gameCount",
    query: { enabled: isDeployed.rockPaperScissors, refetchInterval: POLL_MS },
  });

  const count = countQuery.data ? Number(countQuery.data) : 0;
  const ids = Array.from({ length: count }, (_, i) => i);

  const itemsQuery = useReadContracts({
    contracts: ids.map((id) => ({
      address: contracts.rockPaperScissors.address,
      abi: contracts.rockPaperScissors.abi,
      functionName: "getGame",
      args: [BigInt(id)],
    })),
    query: { enabled: ids.length > 0, refetchInterval: POLL_MS },
  });

  const games: RpsGameData[] = ids
    .map((id, i) => {
      const result = itemsQuery.data?.[i];
      if (!result || result.status !== "success") return null;
      return { id, ...(result.result as Omit<RpsGameData, "id">) };
    })
    .filter((g): g is RpsGameData => g !== null)
    .reverse();

  return {
    games,
    isLoading: countQuery.isLoading || (ids.length > 0 && itemsQuery.isLoading),
    refetch: () => {
      countQuery.refetch();
      itemsQuery.refetch();
    },
  };
}

export function useRpsGame(id: number) {
  const query = useReadContract({
    address: contracts.rockPaperScissors.address,
    abi: contracts.rockPaperScissors.abi,
    functionName: "getGame",
    args: [BigInt(id)],
    query: { enabled: isDeployed.rockPaperScissors && id >= 0, refetchInterval: POLL_MS },
  });

  const data = query.data ? ({ id, ...query.data } as RpsGameData) : undefined;

  return { game: data, isLoading: query.isLoading, refetch: query.refetch };
}
