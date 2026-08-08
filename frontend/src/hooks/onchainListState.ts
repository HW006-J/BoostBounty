/**
 * Stabilizes a "count, then fetch each item" onchain read pattern (used by
 * useRequests/useBets/useRpsGames) against transient/inconsistent RPC responses.
 *
 * The escrow/game contracts expose an append-only counter (`requestCount`,
 * `betCount`, `gameCount`: `id = counter++`, never decremented) plus a getter per
 * id. A real onchain count can therefore only grow. If a poll reports a lower
 * count than one we already observed, that read came from a stale/inconsistent
 * RPC node (common with load-balanced public RPC endpoints), not a real onchain
 * event, so it's ignored rather than trusted. Likewise, a per-item read that
 * fails or hasn't completed yet must not erase an item we previously read
 * successfully — the last successful read for each id is kept until a new
 * successful read replaces it.
 */

export interface RawContractResult<T> {
  status: "success" | "failure";
  result?: T;
}

export interface OnchainListState<T> {
  count: number;
  hasCountLoaded: boolean;
  items: Map<number, T>;
  /** Reference to the last `itemsQuery.data` array folded into `items`, so an
   * unchanged (referentially stable) result set is a no-op rather than producing
   * a new state object every render — react-query/wagmi only hand out a new
   * `data` array reference when a fetch actually resolves with fresh data, so
   * this reference check is exactly "did anything new arrive since last time". */
  lastItemsResults?: readonly RawContractResult<T>[];
}

export function createOnchainListState<T>(): OnchainListState<T> {
  return { count: 0, hasCountLoaded: false, items: new Map() };
}

export function applyCountRead<T>(
  state: OnchainListState<T>,
  countData: bigint | undefined,
  isSuccess: boolean,
): OnchainListState<T> {
  if (!isSuccess || countData === undefined) return state;
  const n = Number(countData);
  if (n > state.count || !state.hasCountLoaded) {
    return { ...state, count: Math.max(n, state.count), hasCountLoaded: true };
  }
  return state;
}

export function applyItemsRead<T>(
  state: OnchainListState<T>,
  ids: readonly number[],
  results: readonly RawContractResult<T>[] | undefined,
): OnchainListState<T> {
  if (!results || results === state.lastItemsResults) return state;
  let changed = false;
  const items = new Map(state.items);
  ids.forEach((id, i) => {
    const r = results[i];
    if (r && r.status === "success" && r.result !== undefined) {
      items.set(id, r.result);
      changed = true;
    }
  });
  return { ...state, items: changed ? items : state.items, lastItemsResults: results };
}

export function deriveList<T>(state: OnchainListState<T>): (T & { id: number })[] {
  const out: (T & { id: number })[] = [];
  for (let id = 0; id < state.count; id++) {
    const item = state.items.get(id);
    if (item !== undefined) out.push({ id, ...item });
  }
  return out.reverse();
}

/** True only while we've never successfully shown any data — the one case a
 * full-page skeleton (rather than preserving/retrying in place) is appropriate. */
export function isInitialLoad<T>(
  state: OnchainListState<T>,
  itemsFetching: boolean,
): boolean {
  if (!state.hasCountLoaded) return true;
  return state.count > 0 && state.items.size === 0 && itemsFetching;
}

/** True only when the initial load has definitively failed with nothing to show
 * yet — distinct from "confirmed zero" and from "a background refresh failed". */
export function isInitialLoadError<T>(
  state: OnchainListState<T>,
  countErrored: boolean,
  itemsErrored: boolean,
): boolean {
  if (!state.hasCountLoaded) return countErrored;
  return state.count > 0 && state.items.size === 0 && itemsErrored;
}
