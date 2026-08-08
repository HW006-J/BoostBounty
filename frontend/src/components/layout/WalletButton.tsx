"use client";

import { useEffect, useRef, useState } from "react";
import { useAccount, useBalance, useChainId, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { monadTestnet, foundry } from "viem/chains";
import { formatEther } from "viem";
import { Button } from "@/components/ui/Button";
import { appKitEnabled, isLocalDev, anvilDevAccounts } from "@/lib/wagmi";
import { AppKitWalletButton } from "@/components/layout/AppKitWalletButton";

function truncateAddress(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function ConnectedPanel({
  address,
  isWrongNetwork,
  onSwitch,
  onDisconnect,
}: {
  address: `0x${string}`;
  isWrongNetwork: boolean;
  onSwitch: () => void;
  onDisconnect: () => void;
}) {
  const { data: balance } = useBalance({ address, query: { enabled: Boolean(address) } });
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickAway(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickAway);
    return () => document.removeEventListener("mousedown", onClickAway);
  }, []);

  if (isWrongNetwork) {
    return (
      <Button variant="danger" size="sm" onClick={onSwitch}>
        Switch to Monad
      </Button>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 text-caption font-bold text-ink transition hover:bg-brand-50"
      >
        <span className="h-2 w-2 rounded-full bg-success-500" />
        {balance && (
          <span className="hidden text-ink-muted sm:inline">
            {Number(formatEther(balance.value)).toFixed(2)} MON
          </span>
        )}
        <span>{truncateAddress(address)}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-20 w-44 rounded-lg border border-border bg-surface p-1.5 shadow-card">
          <button
            onClick={() => {
              onDisconnect();
              setOpen(false);
            }}
            className="w-full rounded-md px-3 py-2 text-left text-caption font-bold text-danger-600 hover:bg-danger-50"
          >
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}

function InjectedWalletButton() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connectors, connect, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const [pickerOpen, setPickerOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickAway(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setPickerOpen(false);
    }
    document.addEventListener("mousedown", onClickAway);
    return () => document.removeEventListener("mousedown", onClickAway);
  }, []);

  const isWrongNetwork =
    isConnected && chainId !== monadTestnet.id && !(isLocalDev && chainId === foundry.id);

  if (isConnected && address) {
    return (
      <ConnectedPanel
        address={address}
        isWrongNetwork={isWrongNetwork}
        onSwitch={() => switchChain({ chainId: monadTestnet.id })}
        onDisconnect={() => disconnect()}
      />
    );
  }

  if (connectors.length <= 1) {
    return (
      <Button
        size="sm"
        loading={isPending}
        onClick={() => connect({ connector: connectors[0] })}
      >
        Connect Wallet
      </Button>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <Button size="sm" loading={isPending} onClick={() => setPickerOpen((v) => !v)}>
        Connect Wallet
      </Button>
      {pickerOpen && (
        <div className="absolute right-0 top-12 z-20 w-56 rounded-lg border border-border bg-surface p-1.5 shadow-card">
          {(() => {
            let mockIndex = 0;
            return connectors.map((connector) => {
              const isMock = connector.name === "Mock Connector";
              const label = isMock
                ? `Dev Wallet ${mockIndex + 1} (${truncateAddress(anvilDevAccounts[mockIndex++] ?? "")})`
                : connector.name;
              return (
                <button
                  key={connector.uid}
                  onClick={() => {
                    connect({ connector });
                    setPickerOpen(false);
                  }}
                  className="w-full rounded-md px-3 py-2 text-left text-caption font-bold text-ink hover:bg-brand-50"
                >
                  {label}
                </button>
              );
            });
          })()}
        </div>
      )}
    </div>
  );
}

export function WalletButton() {
  return appKitEnabled ? <AppKitWalletButton /> : <InjectedWalletButton />;
}
