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
 *
 * A *first-ever* successful count read reporting 0 gets the same skepticism: on
 * a rate-limited/multi-node public RPC, one lone "successful" 0 can itself be a
 * stale/inconsistent response (a node that hasn't caught up yet), completely
 * indistinguishable at the JSON-RPC layer from a genuinely empty contract. A
 * nonzero first read is self-corroborating (it's a specific value, not just an
 * absence) and is trusted immediately; a zero first read is only trusted once a
 * second, independent successful read confirms it — see ZERO_CONFIRMATION_READS.
 */

export interface RawContractResult<T> {
  status: "success" | "failure";
  result?: T;
}

const ZERO_CONFIRMATION_READS = 2;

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
  /** react-query's `dataUpdatedAt` for the last count read this state folded in,
   * so repeated renders of the *same* successful read (no new poll yet) don't
   * get mistaken for a fresh confirmation — a scalar bigint has no reference
   * identity to check the way `lastItemsResults` does for arrays. */
  lastCountUpdatedAt?: number;
  /** Consecutive genuinely-new successful reads, before any count has ever been
   * trusted, that reported 0 — see ZERO_CONFIRMATION_READS. */
  pendingZeroReads: number;
}

export function createOnchainListState<T>(): OnchainListState<T> {
  return { count: 0, hasCountLoaded: false, items: new Map(), pendingZeroReads: 0 };
}

export function applyCountRead<T>(
  state: OnchainListState<T>,
  countData: bigint | undefined,
  isSuccess: boolean,
  dataUpdatedAt: number,
): OnchainListState<T> {
  if (!isSuccess || countData === undefined) return state;
  if (dataUpdatedAt === state.lastCountUpdatedAt) return state;
  const n = Number(countData);

  if (state.hasCountLoaded) {
    if (n > state.count) return { ...state, count: n, lastCountUpdatedAt: dataUpdatedAt };
    return { ...state, lastCountUpdatedAt: dataUpdatedAt };
  }

  if (n > 0) {
    return {
      ...state,
      count: n,
      hasCountLoaded: true,
      pendingZeroReads: 0,
      lastCountUpdatedAt: dataUpdatedAt,
    };
  }

  const pendingZeroReads = state.pendingZeroReads + 1;
  const confirmed = pendingZeroReads >= ZERO_CONFIRMATION_READS;
  return {
    ...state,
    hasCountLoaded: confirmed,
    pendingZeroReads,
    lastCountUpdatedAt: dataUpdatedAt,
  };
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

/** True while we've never confirmed any data yet and we're not in a settled
 * error state — the one case a full-page skeleton (rather than
 * preserving/retrying in place) is appropriate. This covers actively fetching
 * *and* the idle window between a successful-but-unconfirmed zero read (see
 * ZERO_CONFIRMATION_READS) and the next poll — that idle moment has no error
 * and no data to show, so it must read as "still loading", not fall through to
 * the real empty state. While the count has never loaded, this is defined as
 * the exact negation of `isInitialLoadError`, so every render is classified as
 * one or the other — never neither. */
export function isInitialLoad<T>(
  state: OnchainListState<T>,
  countFetching: boolean,
  countErrored: boolean,
  itemsFetching: boolean,
): boolean {
  if (!state.hasCountLoaded) return countFetching || !countErrored;
  return state.count > 0 && state.items.size === 0 && itemsFetching;
}

/** True only when the initial load has definitively and currently failed with
 * nothing to show yet — distinct from "confirmed zero", from "a background
 * refresh failed", and from "idle while waiting to confirm a pending zero". */
export function isInitialLoadError<T>(
  state: OnchainListState<T>,
  countFetching: boolean,
  countErrored: boolean,
  itemsErrored: boolean,
): boolean {
  if (!state.hasCountLoaded) return !countFetching && countErrored;
  return state.count > 0 && state.items.size === 0 && itemsErrored;
}
