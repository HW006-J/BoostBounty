# BoostBounty — frontend

Next.js (App Router) + TypeScript + Tailwind v4 frontend for BoostBounty, a gaming
bounty and friend-challenge platform on Monad. Talks directly to the contracts in
`../contracts` via wagmi/viem — no backend, no indexer. See `../BRAND.md` for the
design system and `../README.md` for the overall submission.

## Setup

```bash
npm install
cp .env.local.example .env.local
```

Fill in `.env.local` with the deployed contract addresses (see `../contracts/README.md`
for deployment steps). Without them, the app still runs — every list/detail page
falls back to a "not deployed yet" empty state rather than showing anything fake.

```bash
npm run dev
```

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_GAMING_REQUEST_ESCROW_ADDRESS` | For Requests | From `forge script` deploy output |
| `NEXT_PUBLIC_FRIEND_BET_ESCROW_ADDRESS` | For Bets | From `forge script` deploy output |
| `NEXT_PUBLIC_RPS_ADDRESS` | For Arcade | From `forge script` deploy output |
| `NEXT_PUBLIC_MONAD_RPC_URL` | Optional | Overrides the default public Monad Testnet RPC |
| `NEXT_PUBLIC_REOWN_PROJECT_ID` | Optional | Free at [cloud.reown.com](https://cloud.reown.com) — enables the polished multi-wallet AppKit modal. Without it, wallet connection still works via the browser's injected wallet (MetaMask etc.) |

## Local testing without a real wallet

In development (`npm run dev`), two extra "Dev Wallet" connectors are available in
the wallet picker, backed by wagmi's `mock` connector pointed at Anvil's first two
default dev accounts. This lets you test two-party flows (requester + worker, bet
creator + opponent, RPS creator + opponent) entirely locally:

```bash
# terminal 1
anvil
# terminal 2
cd ../contracts
PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast
# copy the three deployed addresses into frontend/.env.local, then:
npm run dev
```

Dev Wallet connectors and the local Foundry chain are only ever compiled in for
`NODE_ENV=development` — production builds only know about Monad Testnet.

## Architecture notes

- **No indexer.** Lists (`/requests`, `/bets`, `/arcade`) read `requestCount`/
  `betCount`/`gameCount` then batch-fetch every item with `useReadContracts`
  (multicall). Fine at hackathon scale; swap for an indexer if this ever needs to
  scale past a few hundred items per contract.
- **RPS commit-reveal.** The creator's move + salt are generated client-side
  (`src/lib/rpsCommit.ts`) and stashed in `localStorage` right after the create
  transaction confirms, so the reveal screen can auto-fill later. If that's missing
  (different device, cleared storage), the reveal screen has a manual fallback.
- **My Activity** aggregates the three contracts' full lists client-side, filtered
  by the connected address — see `src/hooks/useMyActivity.ts`.
