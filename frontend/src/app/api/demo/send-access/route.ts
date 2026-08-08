import { NextResponse, type NextRequest } from "next/server";
import { takeDemoCredentials } from "@/lib/demoCredentialsStore";
import { sendIMessage } from "@/lib/imessage";
import { normalizePhoneNumber } from "@/lib/phone";

// Hackathon-demo only: not a production-secure credential handoff. Sends previously
// stored gaming credentials to the worker-supplied recipient via Messages.app once
// a worker's acceptance transaction is confirmed. The phone number stays offchain —
// it arrives only in this request body, never in calldata, events, or NEXT_PUBLIC_*.
export const dynamic = "force-dynamic";

interface SendAccessBody {
  requestId?: unknown;
  recipient?: unknown;
}

export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV !== "development" || process.platform !== "darwin") {
    return NextResponse.json(
      { error: "Demo iMessage handoff is only available in local development on macOS." },
      { status: 403 },
    );
  }

  let body: SendAccessBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const requestId =
    typeof body.requestId === "string" || typeof body.requestId === "number" ? String(body.requestId) : "";
  if (!requestId) {
    return NextResponse.json({ error: "Missing requestId." }, { status: 400 });
  }

  const recipient = typeof body.recipient === "string" ? normalizePhoneNumber(body.recipient) : null;
  if (!recipient) {
    return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  }

  const creds = await takeDemoCredentials(requestId);
  if (!creds) {
    return NextResponse.json({ error: "No stored access details for this request." }, { status: 404 });
  }

  const message = [
    "🎮 BOOSTBOUNTY",
    "",
    "You accepted a gaming bounty.",
    "",
    `Game: ${creds.game}`,
    `Task: ${creds.task}`,
    "",
    `Username: ${creds.username}`,
    `Password: ${creds.password}`,
    "",
    "Complete the task and BoostBounty will verify the result.",
  ].join("\n");

  try {
    await sendIMessage(recipient, message);
  } catch {
    return NextResponse.json({ error: "Could not send access details." }, { status: 502 });
  }

  return NextResponse.json({ success: true });
}
