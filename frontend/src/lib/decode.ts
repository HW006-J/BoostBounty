import { decodeEventLog, type Abi, type Address, type Log } from "viem";

/** Pulls the `id` argument off the first matching event in a transaction receipt —
 * used right after creating a request/bet/game to jump straight to its detail page
 * without an extra round-trip read. */
export function decodeCreatedId(
  logs: readonly Log[],
  abi: Abi,
  address: Address,
  eventName: string,
): number | undefined {
  for (const log of logs) {
    if (log.address.toLowerCase() !== address.toLowerCase()) continue;
    try {
      const decoded = decodeEventLog({ abi, data: log.data, topics: log.topics, eventName });
      const id = (decoded.args as { id?: bigint }).id;
      if (typeof id === "bigint") return Number(id);
    } catch {
      // log didn't match this event's shape — keep scanning
    }
  }
  return undefined;
}
