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

/** Simulates one poll cycle: fold a count read, then an items read, into state. */
function poll(
  state: OnchainListState<Item>,
  countData: bigint | undefined,
  countSuccess: boolean,
  itemResults: ReturnType<typeof success | typeof failure>[] | undefined,
): OnchainListState<Item> {
  const afterCount = applyCountRead(state, countData, countSuccess);
  const ids = Array.from({ length: afterCount.count }, (_, i) => i);
  return applyItemsRead(afterCount, ids, itemResults);
}

describe("onchain list state — real chain reads", () => {
  it("a successful read populates items", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 2n, true, [success("a"), success("b")]);

    expect(deriveList(state)).toEqual([
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
    expect(isInitialLoad(state, false)).toBe(false);
    expect(isInitialLoadError(state, false, false)).toBe(false);
  });

  it("a genuine successful zero-count response produces an empty state, not a loading one", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 0n, true, []);

    expect(deriveList(state)).toEqual([]);
    expect(isInitialLoad(state, false)).toBe(false);
    expect(isInitialLoadError(state, false, false)).toBe(false);
  });

  it("background refetch failure preserves previous items", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 2n, true, [success("a"), success("b")]);

    // Background poll: count read errors outright (isSuccess: false), items query
    // also errors — nothing new comes in, but nothing should be thrown away either.
    state = poll(state, undefined, false, undefined);

    expect(deriveList(state)).toEqual([
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
    expect(isInitialLoad(state, false)).toBe(false);
    expect(isInitialLoadError(state, true, true)).toBe(false);
  });

  it("a transient RPC read reporting a lower count than previously observed is ignored", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 3n, true, [success("a"), success("b"), success("c")]);

    // A "successful" (per JSON-RPC) but stale/lagging-node response claims count=0.
    state = poll(state, 0n, true, []);

    expect(state.count).toBe(3);
    expect(deriveList(state)).toEqual([
      { id: 2, label: "c" },
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
  });

  it("background loading (new items query key, no data yet) does not clear existing cards", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 2n, true, [success("a"), success("b")]);

    // Count grew to 3 (a real new request came in); the items multicall for the
    // new, longer contracts array hasn't resolved yet, so results is undefined —
    // this must not be confused with "loading" that wipes the list.
    const afterCount = applyCountRead(state, 3n, true);
    const midFlight = applyItemsRead(afterCount, [0, 1, 2], undefined);

    expect(deriveList(midFlight)).toEqual([
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
    expect(isInitialLoad(midFlight, true)).toBe(false);
  });

  it("per-item read failures don't drop items that were previously read successfully", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 2n, true, [success("a"), success("b")]);

    // Multicall partially reverts for id 1 this round; id 0 still resolves fine.
    state = poll(state, 2n, true, [success("a"), failure()]);

    expect(deriveList(state)).toEqual([
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
  });

  it("recovery after an RPC failure updates to the newly confirmed state", () => {
    let state = createOnchainListState<Item>();
    state = poll(state, 2n, true, [success("a"), success("b")]);
    state = poll(state, undefined, false, undefined); // transient failure
    state = poll(state, 3n, true, [success("a"), success("b"), success("c")]); // recovers + grows

    expect(deriveList(state)).toEqual([
      { id: 2, label: "c" },
      { id: 1, label: "b" },
      { id: 0, label: "a" },
    ]);
  });

  it("shows a full loading state only before anything has ever loaded", () => {
    const state = createOnchainListState<Item>();
    expect(isInitialLoad(state, false)).toBe(true);

    const afterCount = applyCountRead(state, 2n, true);
    // Count is known but the items for it have never come back yet.
    expect(isInitialLoad(afterCount, true)).toBe(true);
  });

  it("surfaces a retry state only when the very first load fails with nothing to show", () => {
    const state = createOnchainListState<Item>();
    expect(isInitialLoadError(state, true, false)).toBe(true);

    const afterCount = applyCountRead(state, 2n, true);
    expect(isInitialLoadError(afterCount, false, true)).toBe(true);

    const loaded = poll(state, 2n, true, [success("a"), success("b")]);
    // Once we have data, a later error is not an "initial load" error.
    expect(isInitialLoadError(loaded, true, true)).toBe(false);
  });
});
