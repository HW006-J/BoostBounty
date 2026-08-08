import type { Address } from "viem";
import { gamingRequestEscrowAbi } from "@/lib/abi/GamingRequestEscrow";
import { friendBetEscrowAbi } from "@/lib/abi/FriendBetEscrow";
import { rockPaperScissorsAbi } from "@/lib/abi/RockPaperScissors";

function optionalAddress(value: string | undefined): Address | undefined {
  if (!value) return undefined;
  if (!/^0x[0-9a-fA-F]{40}$/.test(value)) return undefined;
  return value as Address;
}

export const gamingRequestEscrowAddress = optionalAddress(
  process.env.NEXT_PUBLIC_GAMING_REQUEST_ESCROW_ADDRESS,
);
export const friendBetEscrowAddress = optionalAddress(
  process.env.NEXT_PUBLIC_FRIEND_BET_ESCROW_ADDRESS,
);
export const rockPaperScissorsAddress = optionalAddress(
  process.env.NEXT_PUBLIC_RPS_ADDRESS,
);

export const contracts = {
  gamingRequestEscrow: {
    address: gamingRequestEscrowAddress,
    abi: gamingRequestEscrowAbi,
  },
  friendBetEscrow: {
    address: friendBetEscrowAddress,
    abi: friendBetEscrowAbi,
  },
  rockPaperScissors: {
    address: rockPaperScissorsAddress,
    abi: rockPaperScissorsAbi,
  },
} as const;

export const isDeployed = {
  gamingRequestEscrow: Boolean(gamingRequestEscrowAddress),
  friendBetEscrow: Boolean(friendBetEscrowAddress),
  rockPaperScissors: Boolean(rockPaperScissorsAddress),
};
