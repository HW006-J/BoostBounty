import { execFile } from "node:child_process";

// Recipient and message are passed as AppleScript `argv` items, never interpolated
// into the script source, so untrusted content can't break out into shell/AppleScript code.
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

export function sendIMessage(recipient: string, message: string): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile("osascript", ["-e", SEND_SCRIPT, recipient, message], (error, _stdout, stderr) => {
      if (error) {
        reject(new Error(stderr?.trim() || error.message));
        return;
      }
      resolve();
    });
  });
}
