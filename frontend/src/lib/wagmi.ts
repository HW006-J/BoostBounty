import { cookieStorage, createStorage, type Config } from "wagmi";
import { injected, mock } from "wagmi/connectors";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { createAppKit } from "@reown/appkit/react";
import { monadTestnet, foundry } from "viem/chains";
import type { AppKitNetwork, CustomRpcUrlMap } from "@reown/appkit-common";

export const isLocalDev = process.env.NODE_ENV === "development";

/** First two accounts from Foundry/Anvil's default dev mnemonic. Anvil signs
 * transactions from these accounts itself, so they can be driven through wagmi's
 * `mock` connector for browser-testing real two-party onchain flows (requester +
 * worker, bet creator + opponent, etc.) without wallet extensions. */
export const anvilDevAccounts = [
  "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
] as const;
export const anvilDevAccount = anvilDevAccounts[0];

/** Monad Testnet is always available. Foundry (local anvil) is added in dev only,
 * for browser-testing the app against a locally deployed copy of the contracts
 * before the real Monad Testnet deployment happens. */
export const networks = (
  isLocalDev ? [foundry, monadTestnet] : [monadTestnet]
) as [AppKitNetwork, ...AppKitNetwork[]];

const reownProjectId = process.env.NEXT_PUBLIC_REOWN_PROJECT_ID;

/** Without this, reads fall back to viem's bundled default Monad Testnet RPC
 * (a shared public endpoint) instead of the operator-configured one. Reown
 * appends a custom URL onto a `fallback([custom, ...chainDefaults])` transport
 * rather than replacing the defaults, so a custom URL that's actually just the
 * chain's own default (as NEXT_PUBLIC_MONAD_RPC_URL currently is) would make
 * every request hit that one rate-limited public endpoint twice — once as
 * "custom", once as viem falls through to the chain's own default entry — so
 * it's only wired up when it's a genuinely different endpoint. */
const monadRpcUrl = process.env.NEXT_PUBLIC_MONAD_RPC_URL;
const isDistinctRpcUrl =
  Boolean(monadRpcUrl) &&
  !(monadTestnet.rpcUrls.default.http as readonly string[]).includes(monadRpcUrl!);
const customRpcUrls: CustomRpcUrlMap | undefined = isDistinctRpcUrl
  ? { [`eip155:${monadTestnet.id}`]: [{ url: monadRpcUrl! }] }
  : undefined;

export const wagmiAdapter = new WagmiAdapter({
  networks,
  projectId: reownProjectId || "dev-placeholder-project-id",
  storage: createStorage({ storage: cookieStorage }),
  connectors: [
    injected(),
    ...(isLocalDev ? anvilDevAccounts.map((account) => mock({ accounts: [account] })) : []),
  ],
  customRpcUrls,
  ssr: true,
});

export const wagmiConfig = wagmiAdapter.wagmiConfig as Config;

/** The AppKit wallet-connect modal only lights up once a real WalletConnect Cloud
 * project ID is configured — see README for how to obtain one before mainnet/real
 * testnet deployment. Without it, the app still works via the browser's injected
 * wallet (MetaMask etc.), just without the polished multi-wallet modal. */
export const appKitEnabled = Boolean(reownProjectId);

let appKitInitialized = false;

export function ensureAppKitInitialized() {
  if (!appKitEnabled || appKitInitialized || typeof window === "undefined") return;
  appKitInitialized = true;
  createAppKit({
    adapters: [wagmiAdapter],
    networks,
    projectId: reownProjectId as string,
    customRpcUrls,
    metadata: {
      name: "BoostBounty",
      description: "Get paid to level up someone else's game.",
      url: typeof window !== "undefined" ? window.location.origin : "https://boostbounty.xyz",
      icons: [],
    },
    features: { analytics: false, email: false, socials: false },
    themeVariables: {
      "--w3m-accent": "#6633f0",
      "--w3m-border-radius-master": "3px",
    },
  });
}
