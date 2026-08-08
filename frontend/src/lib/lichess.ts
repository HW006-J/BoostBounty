/** Lichess game verification — pure parsing/matching logic, kept separate from the
 * Next.js route handler so it can be unit tested without network access. */

export const LICHESS_USER_AGENT = "BoostBounty/1.0 (+https://github.com/HW006-J/BoostBounty)";

/** Lichess `status` values that represent a finished game. Excludes "created",
 * "started" (in progress), "aborted" and "noStart" (never really played). */
const FINISHED_STATUSES = new Set([
  "mate",
  "resign",
  "stalemate",
  "timeout",
  "outoftime",
  "draw",
  "cheat",
  "variantEnd",
  "unknownFinish",
]);

export interface LichessGame {
  id: string;
  status: string;
  createdAt: number;
  lastMoveAt?: number;
  speed?: string;
  perf?: string;
  variant?: string;
  clock?: { initial: number; increment: number };
  players?: {
    white?: { user?: { name?: string } };
    black?: { user?: { name?: string } };
  };
  winner?: "white" | "black";
}

export interface VerifiedWin {
  gameId: string;
  url: string;
  username: string;
  opponent: string;
  color: "white" | "black";
  speed?: string;
  perf?: string;
  clock?: { initial: number; increment: number };
  endedAt: number;
}

/** Parses a Lichess `application/x-ndjson` games response. Malformed or partial
 * lines are skipped rather than throwing — a bad line should never crash
 * verification, it should just fail to match a win. */
export function parseNdjson(text: string): LichessGame[] {
  if (!text) return [];
  const games: LichessGame[] = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (isLichessGame(parsed)) games.push(parsed);
    } catch {
      // skip malformed line
    }
  }
  return games;
}

function isLichessGame(value: unknown): value is LichessGame {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === "string" && typeof v.status === "string" && typeof v.createdAt === "number";
}

/** Finds the first finished game where `username` won at or after `sinceMs`.
 * `excludeGameIds` lets a caller rule out games already used as evidence
 * elsewhere. Returns null if no qualifying win is found. */
export function findVerifiedWin(
  games: LichessGame[],
  username: string,
  sinceMs: number,
  excludeGameIds: string[] = [],
): VerifiedWin | null {
  const uname = username.trim().toLowerCase();
  if (!uname) return null;
  const excluded = new Set(excludeGameIds);

  for (const game of games) {
    if (excluded.has(game.id)) continue;
    if (!FINISHED_STATUSES.has(game.status)) continue;

    const endedAt = game.lastMoveAt ?? game.createdAt;
    if (!endedAt || endedAt < sinceMs || game.createdAt < sinceMs) continue;

    const whiteName = game.players?.white?.user?.name?.toLowerCase();
    const blackName = game.players?.black?.user?.name?.toLowerCase();

    let color: "white" | "black" | null = null;
    if (whiteName === uname) color = "white";
    else if (blackName === uname) color = "black";
    if (!color) continue;

    if (game.winner !== color) continue;

    const opponent = color === "white" ? game.players?.black?.user?.name : game.players?.white?.user?.name;
    if (!opponent) continue;

    return {
      gameId: game.id,
      url: `https://lichess.org/${game.id}`,
      username,
      opponent,
      color,
      speed: game.speed,
      perf: game.perf,
      clock: game.clock,
      endedAt,
    };
  }

  return null;
}

/** Evidence format submitted onchain via `submitEvidence`. Encoded as JSON so
 * the requester's UI can render a rich "Verified by Lichess" card instead of a
 * raw URL, while remaining a plain string as far as the contract is concerned. */
export interface LichessEvidence extends VerifiedWin {
  type: "lichess";
  version: 1;
}

export function encodeLichessEvidence(win: VerifiedWin): string {
  const evidence: LichessEvidence = { type: "lichess", version: 1, ...win };
  return JSON.stringify(evidence);
}

export function decodeLichessEvidence(evidenceURI: string): LichessEvidence | null {
  try {
    const parsed = JSON.parse(evidenceURI);
    if (
      parsed &&
      typeof parsed === "object" &&
      parsed.type === "lichess" &&
      typeof parsed.gameId === "string" &&
      typeof parsed.url === "string"
    ) {
      return parsed as LichessEvidence;
    }
  } catch {
    // not JSON — plain-text evidence, not a Lichess verification
  }
  return null;
}

const SPEED_LABEL: Record<string, string> = {
  ultraBullet: "UltraBullet",
  bullet: "Bullet",
  blitz: "Blitz",
  rapid: "Rapid",
  classical: "Classical",
  correspondence: "Correspondence",
};

export function formatSpeed(win: Pick<VerifiedWin, "speed" | "perf">): string {
  const key = win.speed ?? win.perf ?? "";
  return SPEED_LABEL[key] ?? (key ? key[0].toUpperCase() + key.slice(1) : "Game");
}

export function formatTimeControl(win: Pick<VerifiedWin, "clock">): string | null {
  if (!win.clock) return null;
  const minutes = win.clock.initial / 60;
  const minutesLabel = Number.isInteger(minutes) ? minutes : minutes.toFixed(1);
  return `${minutesLabel}+${win.clock.increment}`;
}

/** A gaming request is treated as a Lichess request if either free-text field
 * mentions Lichess — no contract change needed to opt a request into this flow. */
export function isLichessRequest(game: string, platform: string): boolean {
  return /lichess/i.test(game) || /lichess/i.test(platform);
}
