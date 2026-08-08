import { NextResponse, type NextRequest } from "next/server";
import { LICHESS_USER_AGENT, findVerifiedWin, parseNdjson } from "@/lib/lichess";

// Never cache — verification must reflect the current game history.
export const dynamic = "force-dynamic";

const USERNAME_RE = /^[a-zA-Z0-9_-]{2,30}$/;
const MAX_GAMES = 20;

interface VerifyBody {
  username?: unknown;
  sinceMs?: unknown;
  excludeGameIds?: unknown;
}

export async function POST(req: NextRequest) {
  let body: VerifyBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const sinceMs = typeof body.sinceMs === "number" ? body.sinceMs : undefined;
  const excludeGameIds = Array.isArray(body.excludeGameIds)
    ? body.excludeGameIds.filter((v): v is string => typeof v === "string")
    : [];

  if (!USERNAME_RE.test(username)) {
    return NextResponse.json({ error: "Enter a valid Lichess username." }, { status: 400 });
  }
  if (!sinceMs || sinceMs <= 0) {
    return NextResponse.json({ error: "Missing bounty acceptance time." }, { status: 400 });
  }

  const url = new URL(`https://lichess.org/api/games/user/${encodeURIComponent(username)}`);
  url.searchParams.set("since", String(Math.floor(sinceMs)));
  url.searchParams.set("max", String(MAX_GAMES));
  url.searchParams.set("moves", "false");
  url.searchParams.set("opening", "false");
  url.searchParams.set("sort", "dateDesc");

  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        Accept: "application/x-ndjson",
        "User-Agent": LICHESS_USER_AGENT,
      },
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: "Could not reach Lichess. Try again in a moment." }, { status: 502 });
  }

  if (res.status === 404) {
    return NextResponse.json({ error: `No Lichess account found for "${username}".` }, { status: 404 });
  }
  if (!res.ok) {
    return NextResponse.json({ error: "Lichess API error. Try again in a moment." }, { status: 502 });
  }

  const text = await res.text();
  const games = parseNdjson(text);
  const win = findVerifiedWin(games, username, sinceMs, excludeGameIds);

  if (!win) {
    return NextResponse.json({ verified: false });
  }

  return NextResponse.json({ verified: true, win });
}
