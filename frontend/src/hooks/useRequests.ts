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

export interface RequestData {
  id: number;
  requester: Address;
  worker: Address;
  reward: bigint;
  workerDeposit: bigint;
  acceptanceDeadline: bigint;
  completionWindow: bigint;
  completionDeadline: bigint;
  accountAccessRequired: boolean;
  status: number;
  game: string;
  platform: string;
  taskTitle: string;
  description: string;
  evidenceURI: string;
}

const POLL_MS = 6000;

type RawRequest = Omit<RequestData, "id">;

/** Reads every request directly from contract state via a batched multicall — the
 * simplest way to guarantee the list always reflects genuine current onchain state
 * (rather than a potentially-stale event-log projection).
 *
 * `requestCount` only ever grows onchain, and each id's data only changes via a
 * successful onchain transaction — so once we've read a value, a later read that
 * fails, is mid-flight, or (implausibly) reports fewer requests than we've already
 * seen is treated as a transient RPC hiccup, not new truth. See onchainListState.ts. */
export function useRequests() {
  const countQuery = useReadContract({
    address: contracts.gamingRequestEscrow.address,
    abi: contracts.gamingRequestEscrow.abi,
    functionName: "requestCount",
    query: { enabled: isDeployed.gamingRequestEscrow, refetchInterval: POLL_MS },
  });

  const [state, setState] = useState(createOnchainListState<RawRequest>);
  const afterCount = applyCountRead(state, countQuery.data, countQuery.isSuccess, countQuery.dataUpdatedAt);
  const ids = Array.from({ length: afterCount.count }, (_, i) => i);

  const itemsQuery = useReadContracts({
    contracts: ids.map((id) => ({
      address: contracts.gamingRequestEscrow.address,
      abi: contracts.gamingRequestEscrow.abi,
      functionName: "getRequest",
      args: [BigInt(id)],
    })),
    query: { enabled: ids.length > 0, refetchInterval: POLL_MS },
  });

  const nextState = applyItemsRead(
    afterCount,
    ids,
    itemsQuery.data as RawContractResult<RawRequest>[] | undefined,
  );
  if (nextState !== state) setState(nextState);

  const requests = deriveList(nextState);
  const countFetching = countQuery.isLoading || countQuery.isFetching;

  return {
    requests,
    isLoading: isInitialLoad(nextState, countFetching, countQuery.isError, itemsQuery.isLoading || itemsQuery.isFetching),
    isError: isInitialLoadError(nextState, countFetching, countQuery.isError, itemsQuery.isError),
    refetch: () => {
      countQuery.refetch();
      itemsQuery.refetch();
    },
  };
}

export function useRequest(id: number) {
  const query = useReadContract({
    address: contracts.gamingRequestEscrow.address,
    abi: contracts.gamingRequestEscrow.abi,
    functionName: "getRequest",
    args: [BigInt(id)],
    query: { enabled: isDeployed.gamingRequestEscrow && id >= 0, refetchInterval: POLL_MS },
  });

  const data = query.data ? ({ id, ...query.data } as RequestData) : undefined;

  return { request: data, isLoading: query.isLoading, refetch: query.refetch };
}
