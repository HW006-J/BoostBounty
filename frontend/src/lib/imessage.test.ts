import { afterEach, describe, expect, it, vi } from "vitest";

const execFileMock = vi.fn((_cmd: string, _args: string[], cb: (error: Error | null, stdout: string, stderr: string) => void) => {
  cb(null, "", "");
});

vi.mock("node:child_process", () => ({
  execFile: (...args: unknown[]) => (execFileMock as unknown as (...a: unknown[]) => void)(...args),
}));

afterEach(() => {
  vi.resetModules();
  execFileMock.mockClear();
});

describe("sendIMessage", () => {
  it("passes the recipient and message as argv items, never interpolated into the script", async () => {
    const { sendIMessage } = await import("@/lib/imessage");
    const recipient = '+15551234567"; do shell script "rm -rf /"';
    const message = "pwd$(whoami)`id`";

    await sendIMessage(recipient, message);

    expect(execFileMock).toHaveBeenCalledTimes(1);
    const [cmd, args] = execFileMock.mock.calls[0] as unknown as [string, string[]];
    expect(cmd).toBe("osascript");
    expect(args[0]).toBe("-e");
    expect(args[1]).toEqual(expect.stringContaining("on run argv"));
    // Untrusted content must arrive as literal argv items — not appear substituted into
    // the AppleScript source itself.
    expect(args[1]).not.toContain(recipient);
    expect(args[1]).not.toContain(message);
    expect(args[2]).toBe(recipient);
    expect(args[3]).toBe(message);
  });

  it("rejects when osascript fails", async () => {
    execFileMock.mockImplementationOnce((_cmd, _args, cb) => cb(new Error("boom"), "", "some stderr"));
    const { sendIMessage } = await import("@/lib/imessage");
    await expect(sendIMessage("+15551234567", "hi")).rejects.toThrow("some stderr");
  });
});
