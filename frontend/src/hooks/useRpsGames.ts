"use client";

import { useState } from "react";
import { useReadContract, useReadContracts } from "wagmi";
import type { Address } from "viem";
import { contracts, isDeployed } from "@/lib/contracts";
import {
  applyCountRead,
  applyItemsRead,
  createOnchainListState,
  deriveList,
  isInitialLoad,
  isInitialLoadError,
  type RawContractResult,
} from "@/hooks/onchainListState";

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

type RawGame = Omit<RpsGameData, "id">;

/** `gameCount` only ever grows onchain, and each id's data only changes via a
 * successful onchain transaction — so a read that fails, is mid-flight, or
 * (implausibly) reports fewer games than we've already seen is treated as a
 * transient RPC hiccup, not new truth. See onchainListState.ts. */
export function useRpsGames() {
  const countQuery = useReadContract({
    address: contracts.rockPaperScissors.address,
    abi: contracts.rockPaperScissors.abi,
    functionName: "gameCount",
    query: { enabled: isDeployed.rockPaperScissors, refetchInterval: POLL_MS },
  });

  const [state, setState] = useState(createOnchainListState<RawGame>);
  const afterCount = applyCountRead(state, countQuery.data, countQuery.isSuccess, countQuery.dataUpdatedAt);
  const ids = Array.from({ length: afterCount.count }, (_, i) => i);

  const itemsQuery = useReadContracts({
    contracts: ids.map((id) => ({
      address: contracts.rockPaperScissors.address,
      abi: contracts.rockPaperScissors.abi,
      functionName: "getGame",
      args: [BigInt(id)],
    })),
    query: { enabled: ids.length > 0, refetchInterval: POLL_MS },
  });

  const nextState = applyItemsRead(
    afterCount,
    ids,
    itemsQuery.data as RawContractResult<RawGame>[] | undefined,
  );
  if (nextState !== state) setState(nextState);

  const games = deriveList(nextState);
  const countFetching = countQuery.isLoading || countQuery.isFetching;

  return {
    games,
    isLoading: isInitialLoad(nextState, countFetching, countQuery.isError, itemsQuery.isLoading || itemsQuery.isFetching),
    isError: isInitialLoadError(nextState, countFetching, countQuery.isError, itemsQuery.isError),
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
