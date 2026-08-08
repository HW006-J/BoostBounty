import { NextResponse, type NextRequest } from "next/server";
import { saveDemoCredentials } from "@/lib/demoCredentialsStore";

// Hackathon-demo only: stores private/offchain gaming credentials server-side, keyed by
// request id, so they never touch calldata, contract events, or the public description.
export const dynamic = "force-dynamic";

interface CredentialsBody {
  requestId?: unknown;
  game?: unknown;
  task?: unknown;
  username?: unknown;
  password?: unknown;
}

export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Only available in local development." }, { status: 403 });
  }

  let body: CredentialsBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const requestId =
    typeof body.requestId === "string" || typeof body.requestId === "number" ? String(body.requestId) : "";
  const game = typeof body.game === "string" ? body.game.trim() : "";
  const task = typeof body.task === "string" ? body.task.trim() : "";
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!requestId || !game || !task || !username || !password) {
    return NextResponse.json(
      { error: "Missing requestId, game, task, username, or password." },
      { status: 400 },
    );
  }

  await saveDemoCredentials(requestId, { game, task, username, password });
  return NextResponse.json({ success: true });
}
