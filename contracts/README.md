# BoostBounty — contracts

Solidity contracts (Foundry) for BoostBounty. Three independent escrow contracts,
each with a simple hackathon arbiter for disputes and a pull-payment fallback so a
misbehaving recipient can never block a payout. See `../BRAND.md` and
`../README.md` for product context.

- `src/GamingRequestEscrow.sol` — paid gaming task escrow (post → lock → complete →
  verify → pay)
- `src/FriendBetEscrow.sol` — 1v1 friend challenge escrow. A participant can never
  confirm their own submitted result.
- `src/RockPaperScissors.sol` — instant-play arcade with commit-reveal so the
  opponent can never see the creator's move before choosing their own.
- `src/utils/ReentrancyGuard.sol`, `src/utils/PullPayment.sol` — shared base
  contracts used by all three.

## Build & test

```bash
forge build
forge test        # 67 tests
```

## Deploy

1. Set the deployer key (this account becomes the hackathon arbiter unless
   `ARBITER_ADDRESS` is also set):

   ```bash
   export PRIVATE_KEY=0x...
   ```

2. Run the deploy script against Monad Testnet (chain id `10143`):

   ```bash
   forge script script/Deploy.s.sol \
     --rpc-url https://testnet-rpc.monad.xyz \
     --broadcast
   ```

3. Copy the three logged addresses into `../frontend/.env.local`
   (`NEXT_PUBLIC_GAMING_REQUEST_ESCROW_ADDRESS`,
   `NEXT_PUBLIC_FRIEND_BET_ESCROW_ADDRESS`, `NEXT_PUBLIC_RPS_ADDRESS`).

For local testing without touching Monad Testnet, run `anvil` and pass
`--rpc-url http://127.0.0.1:8545` instead — see `../frontend/README.md` for the
matching frontend dev-wallet setup.
