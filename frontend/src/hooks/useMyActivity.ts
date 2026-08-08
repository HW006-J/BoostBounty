"use client";

import { useAccount } from "wagmi";
import { zeroAddress } from "viem";
import { useRequests, type RequestData } from "@/hooks/useRequests";
import { useBets, type BetData } from "@/hooks/useBets";
import { useRpsGames, type RpsGameData } from "@/hooks/useRpsGames";
import { RequestStatus, BetStatus, RpsStatus } from "@/lib/status";
import { isPast } from "@/lib/format";

export type ActivityItem =
  | { kind: "request"; data: RequestData }
  | { kind: "bet"; data: BetData }
  | { kind: "rps"; data: RpsGameData };

function eqAddr(a: string, b: string | undefined) {
  return Boolean(b) && a.toLowerCase() === (b as string).toLowerCase();
}

export function useMyActivity() {
  const { address } = useAccount();
  const { requests, isLoading: requestsLoading } = useRequests();
  const { bets, isLoading: betsLoading } = useBets();
  const { games, isLoading: gamesLoading } = useRpsGames();

  const created: ActivityItem[] = [];
  const accepted: ActivityItem[] = [];
  const needsAction: ActivityItem[] = [];
  const completed: ActivityItem[] = [];

  if (address) {
    for (const r of requests) {
      const isRequester = eqAddr(r.requester, address);
      const isWorker = r.worker !== zeroAddress && eqAddr(r.worker, address);
      if (!isRequester && !isWorker) continue;

      if (isRequester) created.push({ kind: "request", data: r });
      if (isWorker) accepted.push({ kind: "request", data: r });

      const finalStates: number[] = [RequestStatus.Approved, RequestStatus.Resolved, RequestStatus.Cancelled, RequestStatus.Reclaimed];
      if (finalStates.includes(r.status)) {
        completed.push({ kind: "request", data: r });
        continue;
      }

      const requesterNeedsAction =
        isRequester &&
        (r.status === RequestStatus.Submitted ||
          (r.status === RequestStatus.Open && isPast(r.acceptanceDeadline)) ||
          (r.status === RequestStatus.Accepted && isPast(r.completionDeadline)));
      const workerNeedsAction = isWorker && r.status === RequestStatus.Accepted;

      if (requesterNeedsAction || workerNeedsAction) needsAction.push({ kind: "request", data: r });
    }

    for (const b of bets) {
      const isCreator = eqAddr(b.creator, address);
      const isOpponent = b.opponent !== zeroAddress && eqAddr(b.opponent, address);
      if (!isCreator && !isOpponent) continue;

      if (isCreator) created.push({ kind: "bet", data: b });
      if (isOpponent) accepted.push({ kind: "bet", data: b });

      const finalStates: number[] = [BetStatus.Confirmed, BetStatus.Resolved, BetStatus.Cancelled, BetStatus.Reclaimed];
      if (finalStates.includes(b.status)) {
        completed.push({ kind: "bet", data: b });
        continue;
      }

      const isSubmitter = eqAddr(b.resultSubmitter, address);
      const participantNeedsAction =
        (isCreator || isOpponent) &&
        ((b.status === BetStatus.Open && isCreator && isPast(b.acceptanceDeadline)) ||
          (b.status === BetStatus.Accepted && isPast(b.resultDeadline)) ||
          (b.status === BetStatus.ResultSubmitted && !isSubmitter));

      if (participantNeedsAction) needsAction.push({ kind: "bet", data: b });
    }

    for (const g of games) {
      const isCreator = eqAddr(g.creator, address);
      const isOpponent = g.opponent !== zeroAddress && eqAddr(g.opponent, address);
      if (!isCreator && !isOpponent) continue;

      if (isCreator) created.push({ kind: "rps", data: g });
      if (isOpponent) accepted.push({ kind: "rps", data: g });

      const finalStates: number[] = [RpsStatus.Resolved, RpsStatus.Cancelled, RpsStatus.TimedOut];
      if (finalStates.includes(g.status)) {
        completed.push({ kind: "rps", data: g });
        continue;
      }

      const needsMyAction =
        (isCreator && g.status === RpsStatus.WaitingForReveal) ||
        (isOpponent && g.status === RpsStatus.WaitingForReveal && isPast(g.revealDeadline));

      if (needsMyAction) needsAction.push({ kind: "rps", data: g });
    }
  }

  return {
    created,
    accepted,
    needsAction,
    completed,
    isConnected: Boolean(address),
    isLoading: requestsLoading || betsLoading || gamesLoading,
  };
}
