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
 * seen is treated as a transient RPC hiccup, not new truth. See onchainListState.ts.
 *
 * `useReadContracts` batches the per-id `getRequest` calls into a single multicall3
 * `aggregate3` RPC call. When that one outer call itself fails (rate limit, RPC
 * hiccup), viem's `allowFailure` handling — the wagmi default — swallows the
 * rejection and reports every individual id as `status: "failure"` *without* ever
 * setting `itemsQuery.isError`: the query resolves "successfully" with zero usable
 * results. `itemsBatchFailed` below detects that specific shape (settled, non-empty
 * id list, no id succeeded) and is treated the same as a real query error, so it
 * can never be mistaken for "this wallet's genuine current list is empty". */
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
  const itemsFetching = itemsQuery.isLoading || itemsQuery.isFetching;
  const itemsResults = itemsQuery.data as RawContractResult<RawRequest>[] | undefined;
  const itemsBatchFailed =
    !itemsFetching &&
    ids.length > 0 &&
    (itemsQuery.isError || (itemsResults !== undefined && itemsResults.every((r) => r?.status !== "success")));

  return {
    requests,
    isLoading: isInitialLoad(nextState, countFetching, countQuery.isError, itemsFetching),
    isError: isInitialLoadError(nextState, countFetching, countQuery.isError, itemsBatchFailed),
    refetch: () => {
      countQuery.refetch();
      itemsQuery.refetch();
    },
  };
}

/** `getRequest` is a single (non-batched) call, so — unlike `useRequests` above —
 * an outer RPC failure surfaces directly as `query.isError`; there's no multicall
 * layer to swallow it. A nonexistent id doesn't revert (Solidity mappings return a
 * zero-valued struct for any key), so distinguishing "genuinely doesn't exist" from
 * "hasn't loaded yet" is the caller's job — see RequestDetail, which must check
 * `isLoading`/`isError` before treating a missing `request` as "not found". */
export function useRequest(id: number) {
  const query = useReadContract({
    address: contracts.gamingRequestEscrow.address,
    abi: contracts.gamingRequestEscrow.abi,
    functionName: "getRequest",
    args: [BigInt(id)],
    query: { enabled: isDeployed.gamingRequestEscrow && id >= 0, refetchInterval: POLL_MS },
  });

  const data = query.data ? ({ id, ...query.data } as RequestData) : undefined;

  return {
    request: data,
    isLoading: query.isLoading,
    isError: query.isError && data === undefined,
    refetch: query.refetch,
  };
}
