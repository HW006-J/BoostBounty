import { formatEther, parseEther } from "viem";

export function formatMon(value: bigint, maxDecimals = 4): string {
  const formatted = formatEther(value);
  const [whole, frac] = formatted.split(".");
  if (!frac) return whole;
  const trimmed = frac.slice(0, maxDecimals).replace(/0+$/, "");
  return trimmed ? `${whole}.${trimmed}` : whole;
}

export function parseMon(value: string): bigint {
  return parseEther(value || "0");
}

export function truncateAddress(address: string, chars = 4): string {
  if (address.length <= chars * 2 + 2) return address;
  return `${address.slice(0, chars + 2)}…${address.slice(-chars)}`;
}

export function formatDeadline(timestampSeconds: bigint): string {
  const date = new Date(Number(timestampSeconds) * 1000);
  const now = Date.now();
  const diffMs = date.getTime() - now;

  if (diffMs <= 0) return `Expired ${date.toLocaleDateString()}`;

  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours < 1) return `In ${Math.round(diffMs / 60000)}m`;
  if (diffHours < 24) return `In ${Math.round(diffHours)}h`;
  const diffDays = diffHours / 24;
  return `In ${Math.round(diffDays)}d`;
}

export function formatDuration(seconds: bigint): string {
  const s = Number(seconds);
  if (s < 3600) return `${Math.round(s / 60)} min`;
  if (s < 86400) return `${Math.round(s / 3600)} hours`;
  return `${Math.round(s / 86400)} days`;
}

export function isPast(timestampSeconds: bigint): boolean {
  return Number(timestampSeconds) * 1000 <= Date.now();
}

export function formatRelativeTime(timestampMs: number): string {
  const diffMs = Date.now() - timestampMs;
  if (diffMs < 60_000) return "just now";
  const diffMin = diffMs / 60_000;
  if (diffMin < 60) return `${Math.round(diffMin)}m ago`;
  const diffHours = diffMin / 60;
  if (diffHours < 24) return `${Math.round(diffHours)}h ago`;
  const diffDays = diffHours / 24;
  return `${Math.round(diffDays)}d ago`;
}
