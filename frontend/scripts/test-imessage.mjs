#!/usr/bin/env node
// Standalone smoke test for the iMessage handoff — run this BEFORE wiring send-access
// into the app to confirm Messages.app + AppleScript automation works on this Mac.
//
// Usage:
//   node scripts/test-imessage.mjs "+44XXXXXXXXXX"

import { execFile } from "node:child_process";

const recipient = process.argv[2];
const message = "🎮 BoostBounty test message — if you see this, Messages.app automation works.";

if (!recipient) {
  console.error('Usage: node scripts/test-imessage.mjs "+44XXXXXXXXXX"');
  process.exit(1);
}

const SEND_SCRIPT = `
on run argv
  set targetBuddy to item 1 of argv
  set targetMessage to item 2 of argv
  tell application "Messages"
    set targetService to id of 1st service whose service type = iMessage
    set targetParticipant to buddy targetBuddy of service id targetService
    send targetMessage to targetParticipant
  end tell
end run
`;

execFile("osascript", ["-e", SEND_SCRIPT, recipient, message], (error, _stdout, stderr) => {
  if (error) {
    console.error("Failed to send iMessage:", stderr?.trim() || error.message);
    process.exit(1);
  }
  console.log(`iMessage sent to ${recipient}`);
});
