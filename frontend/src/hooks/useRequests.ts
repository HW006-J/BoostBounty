"use client";

import { useReadContract, useReadContracts } from "wagmi";
import type { Address } from "viem";
import { contracts, isDeployed } from "@/lib/contracts";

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

/** Reads every request directly from contract state via a batched multicall — the
 * simplest way to guarantee the list always reflects genuine current onchain state
 * (rather than a potentially-stale event-log projection). */
export function useRequests() {
  const countQuery = useReadContract({
    address: contracts.gamingRequestEscrow.address,
    abi: contracts.gamingRequestEscrow.abi,
    functionName: "requestCount",
    query: { enabled: isDeployed.gamingRequestEscrow, refetchInterval: POLL_MS },
  });

  const count = countQuery.data ? Number(countQuery.data) : 0;
  const ids = Array.from({ length: count }, (_, i) => i);

  const itemsQuery = useReadContracts({
    contracts: ids.map((id) => ({
      address: contracts.gamingRequestEscrow.address,
      abi: contracts.gamingRequestEscrow.abi,
      functionName: "getRequest",
      args: [BigInt(id)],
    })),
    query: { enabled: ids.length > 0, refetchInterval: POLL_MS },
  });

  const requests: RequestData[] = ids
    .map((id, i) => {
      const result = itemsQuery.data?.[i];
      if (!result || result.status !== "success") return null;
      return { id, ...(result.result as Omit<RequestData, "id">) };
    })
    .filter((r): r is RequestData => r !== null)
    .reverse();

  return {
    requests,
    isLoading: countQuery.isLoading || (ids.length > 0 && itemsQuery.isLoading),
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
