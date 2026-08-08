import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const takeDemoCredentialsMock = vi.fn();
const sendIMessageMock = vi.fn();

vi.mock("@/lib/demoCredentialsStore", () => ({
  takeDemoCredentials: (...args: unknown[]) => takeDemoCredentialsMock(...args),
}));
vi.mock("@/lib/imessage", () => ({
  sendIMessage: (...args: unknown[]) => sendIMessageMock(...args),
}));

function req(body: unknown) {
  return new NextRequest("http://localhost/api/demo/send-access", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

const originalPlatform = process.platform;

function setPlatform(platform: string) {
  Object.defineProperty(process, "platform", { value: platform });
}

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
  setPlatform("darwin");
});

afterEach(() => {
  vi.unstubAllEnvs();
  setPlatform(originalPlatform);
  takeDemoCredentialsMock.mockReset();
  sendIMessageMock.mockReset();
});

describe("POST /api/demo/send-access", () => {
  it("sends the stored credentials to the worker-supplied recipient and never echoes the password back", async () => {
    takeDemoCredentialsMock.mockResolvedValue({
      game: "Lichess",
      task: "Win 1 game",
      username: "shared_account",
      password: "hunter2",
    });
    sendIMessageMock.mockResolvedValue(undefined);

    const { POST } = await import("./route");
    const res = await POST(req({ requestId: 3, recipient: "+44 7123 456789" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ success: true });
    expect(JSON.stringify(data)).not.toContain("hunter2");
    expect(sendIMessageMock).toHaveBeenCalledWith(
      "+447123456789",
      expect.stringContaining("Username: shared_account"),
    );
    expect(sendIMessageMock).toHaveBeenCalledWith("+447123456789", expect.stringContaining("Password: hunter2"));
  });

  it("normalizes a UK local number (leading 0) to E.164 before sending", async () => {
    takeDemoCredentialsMock.mockResolvedValue({
      game: "Lichess",
      task: "Win 1 game",
      username: "shared_account",
      password: "hunter2",
    });
    sendIMessageMock.mockResolvedValue(undefined);

    const { POST } = await import("./route");
    const res = await POST(req({ requestId: 3, recipient: "07123456789" }));

    expect(res.status).toBe(200);
    expect(sendIMessageMock).toHaveBeenCalledWith("+447123456789", expect.any(String));
  });

  it("rejects an invalid recipient without touching stored credentials or sending", async () => {
    const { POST } = await import("./route");
    const res = await POST(req({ requestId: 3, recipient: "not-a-phone-number" }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBeTruthy();
    expect(takeDemoCredentialsMock).not.toHaveBeenCalled();
    expect(sendIMessageMock).not.toHaveBeenCalled();
  });

  it("rejects a missing recipient", async () => {
    const { POST } = await import("./route");
    const res = await POST(req({ requestId: 3 }));
    expect(res.status).toBe(400);
  });

  it("rejects outside development", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { POST } = await import("./route");
    const res = await POST(req({ requestId: 3, recipient: "+447123456789" }));
    expect(res.status).toBe(403);
  });

  it("rejects on non-macOS platforms", async () => {
    setPlatform("linux");
    const { POST } = await import("./route");
    const res = await POST(req({ requestId: 3, recipient: "+447123456789" }));
    expect(res.status).toBe(403);
  });

  it("returns 404 when there are no stored credentials for the request", async () => {
    takeDemoCredentialsMock.mockResolvedValue(undefined);
    const { POST } = await import("./route");
    const res = await POST(req({ requestId: 99, recipient: "+447123456789" }));
    expect(res.status).toBe(404);
    expect(sendIMessageMock).not.toHaveBeenCalled();
  });

  it("reports failure without breaking when Messages.app fails to send", async () => {
    takeDemoCredentialsMock.mockResolvedValue({
      game: "Lichess",
      task: "Win 1 game",
      username: "shared_account",
      password: "hunter2",
    });
    sendIMessageMock.mockRejectedValue(new Error("osascript failed"));

    const { POST } = await import("./route");
    const res = await POST(req({ requestId: 3, recipient: "+447123456789" }));
    const data = await res.json();

    expect(res.status).toBe(502);
    expect(data.error).toBeTruthy();
    expect(JSON.stringify(data)).not.toContain("hunter2");
  });
});
