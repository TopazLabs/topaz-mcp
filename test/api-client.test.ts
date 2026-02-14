/**
 * Tests for the TopazClient — endpoint routing, headers, polling.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { TopazClient, TopazApiError } from "../packages/mcp/src/api/client.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, status: number): Response {
  return new Response(body, { status });
}

function binaryResponse(buf: Buffer, contentType = "image/png"): Response {
  return new Response(buf, {
    status: 200,
    headers: { "Content-Type": contentType },
  });
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

let client: TopazClient;

beforeEach(() => {
  client = new TopazClient({
    apiKey: "test-key-123",
    pollIntervalMs: 0,
    timeoutMs: 500,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// Endpoint routing
// ---------------------------------------------------------------------------

describe("endpoint routing", () => {
  it("enhance with standard model calls /enhance/async", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ process_id: "pid-1", eta: 10 }));
    vi.stubGlobal("fetch", mockFetch);

    await client.enhance({ model: "Standard V2" });
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain("/enhance/async");
    expect(url).not.toContain("/enhance-gen/");
  });

  it("enhance with generative model calls /enhance-gen/async", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ process_id: "pid-2", eta: 30 }));
    vi.stubGlobal("fetch", mockFetch);

    await client.enhance({ model: "Recovery V2" });
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain("/enhance-gen/async");
  });

  for (const model of [
    "Redefine",
    "Standard MAX",
    "Wonder",
    "Bloom",
  ] as const) {
    it(`enhance with "${model}" routes to /enhance-gen/async`, async () => {
      const mockFetch = vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ process_id: `pid-${model}`, eta: 20 }),
        );
      vi.stubGlobal("fetch", mockFetch);

      await client.enhance({ model });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain("/enhance-gen/async");
    });
  }

  for (const model of [
    "Standard V2",
    "Low Resolution V2",
    "CGI",
    "High Fidelity V2",
    "Text Refine",
  ] as const) {
    it(`enhance with "${model}" routes to /enhance/async`, async () => {
      const mockFetch = vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ process_id: `pid-${model}`, eta: 5 }),
        );
      vi.stubGlobal("fetch", mockFetch);

      await client.enhance({ model });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain("/enhance/async");
      expect(url).not.toContain("/enhance-gen/");
    });
  }
});

// ---------------------------------------------------------------------------
// Headers
// ---------------------------------------------------------------------------

describe("headers", () => {
  it("sends X-API-Key on submit", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ process_id: "pid", eta: 1 }));
    vi.stubGlobal("fetch", mockFetch);

    await client.enhance({ model: "Standard V2" });
    const opts = mockFetch.mock.calls[0][1] as RequestInit;
    expect((opts.headers as Record<string, string>)["X-API-Key"]).toBe(
      "test-key-123",
    );
  });

  it("sends X-API-Key on status check", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      jsonResponse({
        process_id: "pid",
        status: "Completed",
        progress: 100,
        eta: 0,
        creation_time: 0,
        modification_time: 0,
      }),
    );
    vi.stubGlobal("fetch", mockFetch);

    await client.getStatus("pid");
    const opts = mockFetch.mock.calls[0][1] as RequestInit;
    expect((opts.headers as Record<string, string>)["X-API-Key"]).toBe(
      "test-key-123",
    );
  });
});

// ---------------------------------------------------------------------------
// Form data with image buffer
// ---------------------------------------------------------------------------

describe("form data with image buffer", () => {
  it("appends image blob and model param to FormData", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ process_id: "pid", eta: 1 }));
    vi.stubGlobal("fetch", mockFetch);

    const imageBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    await client.enhance({
      model: "Standard V2",
      image: imageBuffer,
      image_filename: "test.png",
    });

    const opts = mockFetch.mock.calls[0][1] as RequestInit;
    expect(opts.body).toBeInstanceOf(FormData);
    const form = opts.body as FormData;
    expect(form.has("image")).toBe(true);
    expect(form.get("model")).toBe("Standard V2");
  });
});

// ---------------------------------------------------------------------------
// Status polling
// ---------------------------------------------------------------------------

describe("status polling", () => {
  it("polls through pending/processing until completed", async () => {
    const statuses = [
      {
        process_id: "pid",
        status: "Pending",
        progress: 0,
        eta: 10,
        creation_time: 0,
        modification_time: 0,
      },
      {
        process_id: "pid",
        status: "Processing",
        progress: 50,
        eta: 5,
        creation_time: 0,
        modification_time: 0,
      },
      {
        process_id: "pid",
        status: "Completed",
        progress: 100,
        eta: 0,
        creation_time: 0,
        modification_time: 0,
      },
    ];
    let callIdx = 0;
    const mockFetch = vi.fn().mockImplementation(() => {
      return Promise.resolve(
        jsonResponse(statuses[Math.min(callIdx++, statuses.length - 1)]),
      );
    });
    vi.stubGlobal("fetch", mockFetch);

    const result = await client.pollUntilComplete("pid");
    expect(result.status).toBe("Completed");
    expect(callIdx).toBe(3);
  });

  it("calls onProgress callback", async () => {
    const statuses = [
      {
        process_id: "pid",
        status: "Pending",
        progress: 0,
        eta: 10,
        creation_time: 0,
        modification_time: 0,
      },
      {
        process_id: "pid",
        status: "Completed",
        progress: 100,
        eta: 0,
        creation_time: 0,
        modification_time: 0,
      },
    ];
    let callIdx = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          jsonResponse(statuses[Math.min(callIdx++, statuses.length - 1)]),
        ),
      ),
    );

    const progressStatuses: string[] = [];
    await client.pollUntilComplete("pid", (s) =>
      progressStatuses.push(s.status),
    );
    expect(progressStatuses).toEqual(["Pending", "Completed"]);
  });

  it("throws on timeout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => {
        return Promise.resolve(
          jsonResponse({
            process_id: "pid",
            status: "Processing",
            progress: 50,
            eta: 999,
            creation_time: 0,
            modification_time: 0,
          }),
        );
      }),
    );

    const fastClient = new TopazClient({
      apiKey: "k",
      pollIntervalMs: 10,
      timeoutMs: 50,
    });
    await expect(fastClient.pollUntilComplete("pid")).rejects.toThrow(
      /timed out/,
    );
  });

  it("throws on failure status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          process_id: "pid",
          status: "Failed",
          progress: 0,
          eta: 0,
          creation_time: 0,
          modification_time: 0,
        }),
      ),
    );

    await expect(client.pollUntilComplete("pid")).rejects.toThrow(/failed/i);
  });

  it("throws on cancelled status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          process_id: "pid",
          status: "Cancelled",
          progress: 0,
          eta: 0,
          creation_time: 0,
          modification_time: 0,
        }),
      ),
    );

    await expect(client.pollUntilComplete("pid")).rejects.toThrow(
      /cancelled/i,
    );
  });
});

// ---------------------------------------------------------------------------
// Download
// ---------------------------------------------------------------------------

describe("downloadToFile", () => {
  it("fetches download URL then downloads file", async () => {
    const fakeImage = Buffer.from("fake-png-data");
    const mockFetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/download/")) {
        return Promise.resolve(
          jsonResponse({
            download_url: "https://cdn.topaz.com/result.png",
            expiration: 9999,
          }),
        );
      }
      return Promise.resolve(binaryResponse(fakeImage, "image/png"));
    });
    vi.stubGlobal("fetch", mockFetch);

    const os = await import("node:os");
    const path = await import("node:path");
    const fs = await import("node:fs");
    const tmpDir = path.join(os.tmpdir(), `topaz-test-${Date.now()}`);

    try {
      const filepath = await client.downloadToFile("pid-123", tmpDir);
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(mockFetch.mock.calls[0][0]).toContain("/download/pid-123");
      expect(mockFetch.mock.calls[1][0]).toBe(
        "https://cdn.topaz.com/result.png",
      );
      expect(filepath).toContain("topaz-pid-123.png");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

// ---------------------------------------------------------------------------
// Error handling
// ---------------------------------------------------------------------------

describe("submit error handling", () => {
  it("throws TopazApiError on non-ok response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(textResponse("Bad Request", 400)),
      ),
    );

    await expect(client.enhance({ model: "Standard V2" })).rejects.toThrow(
      TopazApiError,
    );
  });

  it("throws when no process_id in response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ eta: 5 })),
    );

    await expect(client.enhance({ model: "Standard V2" })).rejects.toThrow(
      /process_id/i,
    );
  });
});
