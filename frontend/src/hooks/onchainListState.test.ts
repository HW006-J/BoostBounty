import { describe, expect, it } from "vitest";
import {
  applyCountRead,
  applyItemsRead,
  createOnchainListState,
  deriveList,
  isInitialLoad,
  isInitialLoadError,
  type OnchainListState,
} from "@/hooks/onchainListState";

interface Item {
  label: string;
}

function success(label: string) {
  return { status: "success" as const, result: { label } };
}

function failure() {
  return { status: "failure" as const };
}

/** Simulates one poll cycle: fold a count read, then an items read, into state.
 * `updatedAt` stands in for react-query's `dataUpdatedAt` — each genuinely new
 * count read in a test uses a distinct value, exactly as a real new poll would. */
function poll(
  state: OnchainListState<Item>,
  countData: bigint | undefined,
  countSuccess: boolean,
  itemResults: ReturnType<typeof success | typeof failure>[] | undefined,
  updatedAt: number,
): OnchainListState<Item> {
  const afterCount = applyCountRead(state, countData, countSuccess, updatedAt);
  const ids = Array.from({ length: afterCount.count }, (_, i) => i);
  return applyItemsRead(afterCount, ids, itemResults);
}

describe("onchain list state — real chain reads", () => {
  it("a successful read populates items", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 2n, true, [success("a"), success("b")], 1);

    expect(deriveList(state)).toEqual([
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
    expect(isInitialLoad(state, false, false, false)).toBe(false);
    expect(isInitialLoadError(state, false, false, false)).toBe(false);
  });

  it("a nonzero first read is trusted immediately, no confirmation needed", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 3n, true, [success("a"), success("b"), success("c")], 1);

    expect(state.hasCountLoaded).toBe(true);
    expect(deriveList(state)).toHaveLength(3);
  });

  it("a lone successful zero-count read is NOT enough to confirm empty (could be a lagging RPC node)", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 0n, true, [], 1);

    expect(state.hasCountLoaded).toBe(false);
    // Idle after a successful-but-unconfirmed read: no fetch in flight, no
    // error — still classified as "loading" (skeleton), never the empty state.
    expect(isInitialLoad(state, false, false, false)).toBe(true);
    expect(isInitialLoadError(state, false, false, false)).toBe(false);
    expect(deriveList(state)).toEqual([]);
  });

  it("a second, independently-timed successful zero read confirms genuine emptiness", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 0n, true, [], 1);
    state = poll(state, 0n, true, [], 2);

    expect(state.hasCountLoaded).toBe(true);
    expect(isInitialLoad(state, false, false, false)).toBe(false);
    expect(deriveList(state)).toEqual([]);
  });

  it("a real nonzero read after a pending zero confirmation corrects it immediately", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 0n, true, [], 1);
    state = poll(state, 2n, true, [success("a"), success("b")], 2);

    expect(state.hasCountLoaded).toBe(true);
    expect(deriveList(state)).toHaveLength(2);
  });

  it("re-rendering with the same unresolved read doesn't fake a second confirmation", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 0n, true, [], 1);
    // Same dataUpdatedAt as before — React re-rendering with the exact same
    // query result, not a new poll actually having resolved.
    state = poll(state, 0n, true, [], 1);
    state = poll(state, 0n, true, [], 1);

    expect(state.hasCountLoaded).toBe(false);
    expect(isInitialLoad(state, false, false, false)).toBe(true);
  });

  it("background refetch failure preserves previous items", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 2n, true, [success("a"), success("b")], 1);

    // Background poll: count read errors outright (isSuccess: false), items query
    // also errors — nothing new comes in, but nothing should be thrown away either.
    state = poll(state, undefined, false, undefined, 2);

    expect(deriveList(state)).toEqual([
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
    expect(isInitialLoad(state, false, true, false)).toBe(false);
    expect(isInitialLoadError(state, false, true, true)).toBe(false);
  });

  it("a transient RPC read reporting a lower count than previously observed is ignored", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 3n, true, [success("a"), success("b"), success("c")], 1);

    // A "successful" (per JSON-RPC) but stale/lagging-node response claims count=0.
    state = poll(state, 0n, true, [], 2);

    expect(state.count).toBe(3);
    expect(deriveList(state)).toEqual([
      { id: 2, label: "c" },
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
  });

  it("background loading (new items query key, no data yet) does not clear existing cards", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 2n, true, [success("a"), success("b")], 1);

    // Count grew to 3 (a real new request came in); the items multicall for the
    // new, longer contracts array hasn't resolved yet, so results is undefined —
    // this must not be confused with "loading" that wipes the list.
    const afterCount = applyCountRead(state, 3n, true, 2);
    const midFlight = applyItemsRead(afterCount, [0, 1, 2], undefined);

    expect(deriveList(midFlight)).toEqual([
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
    expect(isInitialLoad(midFlight, false, false, true)).toBe(false);
  });

  it("per-item read failures don't drop items that were previously read successfully", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 2n, true, [success("a"), success("b")], 1);

    // Multicall partially reverts for id 1 this round; id 0 still resolves fine.
    state = poll(state, 2n, true, [success("a"), failure()], 2);

    expect(deriveList(state)).toEqual([
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
  });

  it("recovery after an RPC failure updates to the newly confirmed state", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 2n, true, [success("a"), success("b")], 1);
    state = poll(state, undefined, false, undefined, 2); // transient failure
    state = poll(state, 3n, true, [success("a"), success("b"), success("c")], 3); // recovers + grows

    expect(deriveList(state)).toEqual([
      { id: 2, label: "c" },
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
  });

  it("shows the skeleton while the very first count read is actively in flight", () => {
    const state = createOnchainListState<Item>();
    expect(isInitialLoad(state, true, false, false)).toBe(true);
    expect(isInitialLoadError(state, true, true, false)).toBe(false);

    const afterCount = applyCountRead(state, 2n, true, 1);
    // Count is known but the items for it have never come back yet.
    expect(isInitialLoad(afterCount, false, false, true)).toBe(true);
  });

  it("surfaces a retry state once the first count load settles into an error — never the empty state", () => {
    const state = createOnchainListState<Item>();
    // Settled into a failed, idle state (not actively retrying right now).
    expect(isInitialLoad(state, false, true, false)).toBe(false);
    expect(isInitialLoadError(state, false, true, false)).toBe(true);

    const afterCount = applyCountRead(state, 2n, true, 1);
    expect(isInitialLoadError(afterCount, false, false, true)).toBe(true);

    const loaded = poll(state, 2n, true, [success("a"), success("b")], 1);
    // Once we have data, a later error is not an "initial load" error.
    expect(isInitialLoadError(loaded, false, true, true)).toBe(false);
  });

  it("isInitialLoad and isInitialLoadError are exact opposites before the count ever loads — never both true, never both false", () => {
    const state = createOnchainListState<Item>();
    for (const countFetching of [true, false]) {
      for (const countErrored of [true, false]) {
        const loading = isInitialLoad(state, countFetching, countErrored, false);
        const errored = isInitialLoadError(state, countFetching, countErrored, false);
        expect(loading).toBe(!errored);
      }
    }
  });
});
