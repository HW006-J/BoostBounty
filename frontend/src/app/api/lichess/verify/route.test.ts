import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/lichess/verify/route";
import { LICHESS_USER_AGENT } from "@/lib/lichess";

function req(body: unknown) {
  return new NextRequest("http://localhost/api/lichess/verify", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("POST /api/lichess/verify", () => {
  it("returns a verified win and sends the required User-Agent header", async () => {
    const ndjson =
      JSON.stringify({
        id: "abc123",
        status: "mate",
        createdAt: 2_000_000,
        lastMoveAt: 2_100_000,
        speed: "rapid",
        perf: "rapid",
        players: { white: { user: { name: "Alice" } }, black: { user: { name: "Bob" } } },
        winner: "white",
      }) + "\n";

    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(headers.get("User-Agent")).toBe(LICHESS_USER_AGENT);
      expect(headers.get("Accept")).toBe("application/x-ndjson");
      return new Response(ndjson, { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(req({ username: "Alice", sinceMs: 1_000_000 }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.verified).toBe(true);
    expect(data.win.opponent).toBe("Bob");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports no verified win found", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 200 })));
    const res = await POST(req({ username: "Alice", sinceMs: 1_000_000 }));
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.verified).toBe(false);
  });

  it("surfaces an API failure without crashing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );
    const res = await POST(req({ username: "Alice", sinceMs: 1_000_000 }));
    const data = await res.json();
    expect(res.status).toBe(502);
    expect(data.error).toBeTruthy();
  });

  it("rejects an unknown Lichess username (404)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    const res = await POST(req({ username: "nobodyhere", sinceMs: 1_000_000 }));
    expect(res.status).toBe(404);
  });

  it("rejects a malformed request body", async () => {
    const res = await POST(req({ username: 12345, sinceMs: "soon" }));
    expect(res.status).toBe(400);
  });

  it("rejects a missing acceptance timestamp", async () => {
    const res = await POST(req({ username: "Alice" }));
    expect(res.status).toBe(400);
  });
});
