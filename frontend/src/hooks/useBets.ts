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

type RawBet = Omit<BetData, "id">;

/** `betCount` only ever grows onchain, and each id's data only changes via a
 * successful onchain transaction — so a read that fails, is mid-flight, or
 * (implausibly) reports fewer bets than we've already seen is treated as a
 * transient RPC hiccup, not new truth. See onchainListState.ts. */
export function useBets() {
  const countQuery = useReadContract({
    address: contracts.friendBetEscrow.address,
    abi: contracts.friendBetEscrow.abi,
    functionName: "betCount",
    query: { enabled: isDeployed.friendBetEscrow, refetchInterval: POLL_MS },
  });

  const [state, setState] = useState(createOnchainListState<RawBet>);
  const afterCount = applyCountRead(state, countQuery.data, countQuery.isSuccess, countQuery.dataUpdatedAt);
  const ids = Array.from({ length: afterCount.count }, (_, i) => i);

  const itemsQuery = useReadContracts({
    contracts: ids.map((id) => ({
      address: contracts.friendBetEscrow.address,
      abi: contracts.friendBetEscrow.abi,
      functionName: "getBet",
      args: [BigInt(id)],
    })),
    query: { enabled: ids.length > 0, refetchInterval: POLL_MS },
  });

  const nextState = applyItemsRead(
    afterCount,
    ids,
    itemsQuery.data as RawContractResult<RawBet>[] | undefined,
  );
  if (nextState !== state) setState(nextState);

  const bets = deriveList(nextState);
  const countFetching = countQuery.isLoading || countQuery.isFetching;

  return {
    bets,
    isLoading: isInitialLoad(nextState, countFetching, countQuery.isError, itemsQuery.isLoading || itemsQuery.isFetching),
    isError: isInitialLoadError(nextState, countFetching, countQuery.isError, itemsQuery.isError),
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
