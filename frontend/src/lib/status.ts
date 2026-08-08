import type { BadgeTone } from "@/components/ui/Badge";

/** Enum ordinals mirror the Solidity contracts exactly — see contracts/src/*.sol. */
export const RequestStatus = {
  Open: 0,
  Accepted: 1,
  Submitted: 2,
  Approved: 3,
  Disputed: 4,
  Resolved: 5,
  Cancelled: 6,
  Reclaimed: 7,
} as const;

export const BetStatus = {
  Open: 0,
  Accepted: 1,
  ResultSubmitted: 2,
  Confirmed: 3,
  Disputed: 4,
  Resolved: 5,
  Cancelled: 6,
  Reclaimed: 7,
} as const;

export const RpsStatus = {
  WaitingForOpponent: 0,
  WaitingForReveal: 1,
  Resolved: 2,
  Cancelled: 3,
  TimedOut: 4,
} as const;

interface StatusMeta {
  label: string;
  tone: BadgeTone;
}

export function requestStatusMeta(status: number): StatusMeta {
  switch (status) {
    case RequestStatus.Open:
      return { label: "Open", tone: "info" };
    case RequestStatus.Accepted:
      return { label: "In progress", tone: "info" };
    case RequestStatus.Submitted:
      return { label: "Needs review", tone: "warning" };
    case RequestStatus.Approved:
      return { label: "Paid", tone: "success" };
    case RequestStatus.Disputed:
      return { label: "Disputed", tone: "danger" };
    case RequestStatus.Resolved:
      return { label: "Resolved", tone: "success" };
    case RequestStatus.Cancelled:
      return { label: "Cancelled", tone: "neutral" };
    case RequestStatus.Reclaimed:
      return { label: "Reclaimed", tone: "neutral" };
    default:
      return { label: "Unknown", tone: "neutral" };
  }
}

/** Index into ["POSTED", "ACCEPTED", "EVIDENCE", "PAID"], or -1 if the request
 * left the happy path (disputed/cancelled/reclaimed). */
export function requestStepIndex(status: number): number {
  switch (status) {
    case RequestStatus.Open:
      return 0;
    case RequestStatus.Accepted:
      return 1;
    case RequestStatus.Submitted:
      return 2;
    case RequestStatus.Approved:
    case RequestStatus.Resolved:
      return 3;
    default:
      return -1;
  }
}

export const requestSteps = ["Posted", "Accepted", "Evidence", "Paid"];

export function betStatusMeta(status: number): StatusMeta {
  switch (status) {
    case BetStatus.Open:
      return { label: "Open", tone: "info" };
    case BetStatus.Accepted:
      return { label: "In progress", tone: "info" };
    case BetStatus.ResultSubmitted:
      return { label: "Needs confirmation", tone: "warning" };
    case BetStatus.Confirmed:
      return { label: "Paid", tone: "success" };
    case BetStatus.Disputed:
      return { label: "Disputed", tone: "danger" };
    case BetStatus.Resolved:
      return { label: "Resolved", tone: "success" };
    case BetStatus.Cancelled:
      return { label: "Cancelled", tone: "neutral" };
    case BetStatus.Reclaimed:
      return { label: "Reclaimed", tone: "neutral" };
    default:
      return { label: "Unknown", tone: "neutral" };
  }
}

export function betStepIndex(status: number): number {
  switch (status) {
    case BetStatus.Open:
      return 0;
    case BetStatus.Accepted:
      return 1;
    case BetStatus.ResultSubmitted:
      return 2;
    case BetStatus.Confirmed:
    case BetStatus.Resolved:
      return 3;
    default:
      return -1;
  }
}

export const betSteps = ["Challenge set", "Opponent joined", "Result submitted", "Winner paid"];

export function rpsStatusMeta(status: number): StatusMeta {
  switch (status) {
    case RpsStatus.WaitingForOpponent:
      return { label: "Waiting for opponent", tone: "info" };
    case RpsStatus.WaitingForReveal:
      return { label: "Revealing", tone: "warning" };
    case RpsStatus.Resolved:
      return { label: "Finished", tone: "success" };
    case RpsStatus.Cancelled:
      return { label: "Cancelled", tone: "neutral" };
    case RpsStatus.TimedOut:
      return { label: "Timed out", tone: "danger" };
    default:
      return { label: "Unknown", tone: "neutral" };
  }
}

export function rpsStepIndex(status: number): number {
  switch (status) {
    case RpsStatus.WaitingForOpponent:
      return 0;
    case RpsStatus.WaitingForReveal:
      return 1;
    case RpsStatus.Resolved:
      return 3;
    default:
      return -1;
  }
}

export const rpsSteps = ["Staked", "Opponent joined", "Revealing", "Winner paid"];
