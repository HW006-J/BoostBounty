import { encodePacked, keccak256, type Address, type Hex } from "viem";

export const MOVE_NONE = 0;
export const MOVE_ROCK = 1;
export const MOVE_PAPER = 2;
export const MOVE_SCISSORS = 3;

export const MOVES = [
  { value: MOVE_ROCK, label: "Rock", icon: "🪨" },
  { value: MOVE_PAPER, label: "Paper", icon: "📄" },
  { value: MOVE_SCISSORS, label: "Scissors", icon: "✂️" },
] as const;

export function moveMeta(move: number) {
  return MOVES.find((m) => m.value === move) ?? { value: 0, label: "Unrevealed", icon: "❔" };
}

/** Called from event handlers only (never during render) — crypto.getRandomValues
 * is impure by nature, which is fine outside the render path. */
export function randomSalt(): Hex {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return `0x${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")}` as Hex;
}

/** Mirrors RockPaperScissors.computeCommitHash: keccak256(abi.encodePacked(move, salt, creator)) */
export function computeCommitHash(move: number, salt: Hex, creator: Address): Hex {
  return keccak256(encodePacked(["uint8", "bytes32", "address"], [move, salt, creator]));
}

interface StoredCommit {
  move: number;
  salt: Hex;
}

function storageKey(chainId: number, contractAddress: Address, gameId: number) {
  return `boostbounty:rps:${chainId}:${contractAddress.toLowerCase()}:${gameId}`;
}

/** The creator's move + salt must survive until reveal time, so we stash it in
 * localStorage right after creating the game. If it's ever missing (different
 * device, cleared storage), the reveal screen offers a manual fallback. */
export function saveCommit(
  chainId: number,
  contractAddress: Address,
  gameId: number,
  move: number,
  salt: Hex,
) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    storageKey(chainId, contractAddress, gameId),
    JSON.stringify({ move, salt }),
  );
}

export function loadCommit(
  chainId: number,
  contractAddress: Address,
  gameId: number,
): StoredCommit | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(storageKey(chainId, contractAddress, gameId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredCommit;
  } catch {
    return null;
  }
}
