import { describe, expect, it } from "vitest";
import {
  decodeLichessEvidence,
  encodeLichessEvidence,
  findVerifiedWin,
  isLichessRequest,
  parseNdjson,
  type LichessGame,
} from "@/lib/lichess";

const SINCE = 1_000_000;

function game(overrides: Partial<LichessGame> = {}): LichessGame {
  return {
    id: "game1",
    status: "mate",
    createdAt: SINCE + 1000,
    lastMoveAt: SINCE + 2000,
    speed: "rapid",
    perf: "rapid",
    players: {
      white: { user: { name: "Alice" } },
      black: { user: { name: "Bob" } },
    },
    winner: "white",
    ...overrides,
  };
}

describe("findVerifiedWin", () => {
  it("verifies a win as white", () => {
    const win = findVerifiedWin([game()], "Alice", SINCE);
    expect(win).not.toBeNull();
    expect(win?.color).toBe("white");
    expect(win?.opponent).toBe("Bob");
    expect(win?.gameId).toBe("game1");
  });

  it("verifies a win as black", () => {
    const g = game({ id: "game2", winner: "black" });
    const win = findVerifiedWin([g], "Bob", SINCE);
    expect(win).not.toBeNull();
    expect(win?.color).toBe("black");
    expect(win?.opponent).toBe("Alice");
  });

  it("rejects a draw", () => {
    const g = game({ status: "draw", winner: undefined });
    expect(findVerifiedWin([g], "Alice", SINCE)).toBeNull();
  });

  it("rejects a loss", () => {
    // Bob (black) queried, but white won.
    const g = game({ winner: "white" });
    expect(findVerifiedWin([g], "Bob", SINCE)).toBeNull();
  });

  it("rejects a game that occurred before the acceptance timestamp", () => {
    const g = game({ createdAt: SINCE - 5000, lastMoveAt: SINCE - 4000 });
    expect(findVerifiedWin([g], "Alice", SINCE)).toBeNull();
  });

  it("rejects a game where the supplied username did not participate", () => {
    expect(findVerifiedWin([game()], "Eve", SINCE)).toBeNull();
  });

  it("returns null when there are no games", () => {
    expect(findVerifiedWin([], "Alice", SINCE)).toBeNull();
  });

  it("matches usernames case-insensitively", () => {
    const win = findVerifiedWin([game()], "aLiCe", SINCE);
    expect(win).not.toBeNull();
    expect(win?.color).toBe("white");
  });

  it("skips a game already used as evidence and finds the next qualifying win", () => {
    const used = game({ id: "used-game" });
    const fresh = game({ id: "fresh-game", createdAt: SINCE + 5000, lastMoveAt: SINCE + 6000 });
    const win = findVerifiedWin([used, fresh], "Alice", SINCE, ["used-game"]);
    expect(win?.gameId).toBe("fresh-game");
  });

  it("ignores in-progress games", () => {
    const g = game({ status: "started", winner: undefined });
    expect(findVerifiedWin([g], "Alice", SINCE)).toBeNull();
  });
});

describe("parseNdjson", () => {
  it("parses valid ndjson lines", () => {
    const line1 = JSON.stringify(game({ id: "a" }));
    const line2 = JSON.stringify(game({ id: "b" }));
    const games = parseNdjson(`${line1}\n${line2}\n`);
    expect(games).toHaveLength(2);
    expect(games.map((g) => g.id)).toEqual(["a", "b"]);
  });

  it("skips malformed lines instead of throwing", () => {
    const valid = JSON.stringify(game({ id: "valid" }));
    const games = parseNdjson(`not json at all\n${valid}\n{"incomplete": true}\n\n<html>error</html>`);
    expect(games).toHaveLength(1);
    expect(games[0].id).toBe("valid");
  });

  it("returns an empty array for empty input", () => {
    expect(parseNdjson("")).toEqual([]);
  });
});

describe("lichess evidence encoding", () => {
  it("round-trips a verified win", () => {
    const win = findVerifiedWin([game()], "Alice", SINCE)!;
    const encoded = encodeLichessEvidence(win);
    const decoded = decodeLichessEvidence(encoded);
    expect(decoded).toMatchObject({ type: "lichess", gameId: win.gameId, opponent: "Bob" });
  });

  it("returns null for non-lichess evidence text", () => {
    expect(decodeLichessEvidence("https://example.com/proof.png")).toBeNull();
    expect(decodeLichessEvidence("")).toBeNull();
  });
});

describe("isLichessRequest", () => {
  it("detects lichess from either the game or platform field", () => {
    expect(isLichessRequest("Chess", "Lichess")).toBe(true);
    expect(isLichessRequest("Lichess", "PC")).toBe(true);
    expect(isLichessRequest("chess.com blitz", "Web")).toBe(false);
  });
});
