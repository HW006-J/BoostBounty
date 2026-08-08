import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True only once hydrated on the client — lets components gate reads of
 * browser-only state (e.g. localStorage) without a server/client render mismatch. */
export function useHasMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
