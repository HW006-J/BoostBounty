import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const saveDemoCredentialsMock = vi.fn();

vi.mock("@/lib/demoCredentialsStore", () => ({
  saveDemoCredentials: (...args: unknown[]) => saveDemoCredentialsMock(...args),
}));

function req(body: unknown) {
  return new NextRequest("http://localhost/api/demo/credentials", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
});

afterEach(() => {
  vi.unstubAllEnvs();
  saveDemoCredentialsMock.mockReset();
});

describe("POST /api/demo/credentials", () => {
  it("stores credentials keyed by requestId", async () => {
    saveDemoCredentialsMock.mockResolvedValue(undefined);
    const { POST } = await import("./route");
    const res = await POST(
      req({ requestId: 3, game: "Lichess", task: "Win 1 game", username: "shared_account", password: "hunter2" }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ success: true });
    expect(saveDemoCredentialsMock).toHaveBeenCalledWith("3", {
      game: "Lichess",
      task: "Win 1 game",
      username: "shared_account",
      password: "hunter2",
    });
  });

  it("rejects a request missing required fields", async () => {
    const { POST } = await import("./route");
    const res = await POST(req({ requestId: 3, game: "Lichess" }));
    expect(res.status).toBe(400);
    expect(saveDemoCredentialsMock).not.toHaveBeenCalled();
  });

  it("rejects outside development", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { POST } = await import("./route");
    const res = await POST(
      req({ requestId: 3, game: "Lichess", task: "Win 1 game", username: "shared_account", password: "hunter2" }),
    );
    expect(res.status).toBe(403);
  });
});
