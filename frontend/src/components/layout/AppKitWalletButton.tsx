"use client";

import { useAppKit, useAppKitAccount, useAppKitNetworkCore } from "@reown/appkit/react";
import { monadTestnet } from "viem/chains";
import { Button } from "@/components/ui/Button";

function truncateAddress(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

/** Used only when NEXT_PUBLIC_REOWN_PROJECT_ID is configured — routes wallet
 * connection through Reown AppKit's polished multi-wallet modal. */
export function AppKitWalletButton() {
  const { open } = useAppKit();
  const { address, isConnected } = useAppKitAccount();
  const { chainId } = useAppKitNetworkCore();
  const isWrongNetwork = isConnected && chainId !== monadTestnet.id;

  if (isConnected && address) {
    if (isWrongNetwork) {
      return (
        <Button variant="danger" size="sm" onClick={() => open({ view: "Networks" })}>
          Switch to Monad
        </Button>
      );
    }
    return (
      <button
        onClick={() => open({ view: "Account" })}
        className="flex h-10 items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 text-caption font-bold text-ink transition hover:bg-brand-50"
      >
        <span className="h-2 w-2 rounded-full bg-success-500" />
        {truncateAddress(address)}
      </button>
    );
  }

  return (
    <Button size="sm" onClick={() => open({ view: "Connect" })}>
      Connect Wallet
    </Button>
  );
}
