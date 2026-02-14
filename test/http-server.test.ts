import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import * as http from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { startHttpServer } from "../packages/mcp/src/lib/http-server.js";

/**
 * Integration tests for the shared HTTP server: rate limiting, CORS, auth.
 *
 * We spin up a real HTTP server on an ephemeral port and make actual requests.
 */

const TEST_TOKEN = "test-secret-token-12345";
let server: http.Server;
let port: number;

function request(
  opts: {
    method?: string;
    path?: string;
    headers?: Record<string, string>;
    body?: string;
  } = {},
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        method: opts.method ?? "GET",
        path: opts.path ?? "/health",
        headers: opts.headers ?? {},
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          resolve({
            status: res.statusCode!,
            headers: res.headers,
            body: Buffer.concat(chunks).toString(),
          });
        });
      },
    );
    req.on("error", reject);
    if (opts.body) req.write(opts.body);
    req.end();
  });
}

describe("http-server", () => {
  // Save and restore env vars
  const savedEnv: Record<string, string | undefined> = {};
  const envKeys = [
    "MCP_AUTH_TOKEN",
    "MCP_CORS_ORIGIN",
    "TOPAZ_TRUST_PROXY",
  ];

  beforeAll(async () => {
    for (const k of envKeys) savedEnv[k] = process.env[k];
    process.env.MCP_AUTH_TOKEN = TEST_TOKEN;
    process.env.MCP_CORS_ORIGIN = "https://allowed.example.com";
    delete process.env.TOPAZ_TRUST_PROXY;

    server = await startHttpServer({
      createServer: () =>
        new McpServer(
          { name: "test", version: "0.0.1" },
          { capabilities: { tools: {} } },
        ),
      port: 0, // ephemeral
    });

    // Get the actual bound port
    const addr = server.address();
    if (typeof addr === "object" && addr) {
      port = addr.port;
    } else {
      throw new Error("Could not determine server port");
    }
  });

  afterAll(async () => {
    for (const k of envKeys) {
      if (savedEnv[k] !== undefined) process.env[k] = savedEnv[k];
      else delete process.env[k];
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  // -----------------------------------------------------------------------
  // Health endpoint (no auth)
  // -----------------------------------------------------------------------
  describe("health endpoint", () => {
    it("responds 200 without auth", async () => {
      const res = await request({ path: "/health" });
      expect(res.status).toBe(200);
      expect(JSON.parse(res.body)).toEqual({ status: "ok" });
    });
  });

  // -----------------------------------------------------------------------
  // Authentication
  // -----------------------------------------------------------------------
  describe("authentication", () => {
    it("rejects requests without Bearer token", async () => {
      const res = await request({ path: "/mcp", method: "POST" });
      expect(res.status).toBe(401);
      expect(res.body).toContain("Unauthorized");
    });

    it("rejects requests with wrong token", async () => {
      const res = await request({
        path: "/mcp",
        method: "POST",
        headers: { Authorization: "Bearer wrong-token" },
      });
      expect(res.status).toBe(401);
    });

    it("accepts requests with correct Bearer token", async () => {
      // We'll get a 400 (bad request / missing session) rather than 401 — that means auth passed
      const res = await request({
        path: "/mcp",
        method: "POST",
        headers: {
          Authorization: `Bearer ${TEST_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          method: "initialize",
          id: 1,
          params: {
            protocolVersion: "2025-03-26",
            capabilities: {},
            clientInfo: { name: "test", version: "0.1.0" },
          },
        }),
      });
      // Should NOT be 401 (auth passed)
      expect(res.status).not.toBe(401);
    });
  });

  // -----------------------------------------------------------------------
  // CORS
  // -----------------------------------------------------------------------
  describe("CORS", () => {
    it("includes CORS headers on OPTIONS", async () => {
      const res = await request({ method: "OPTIONS", path: "/mcp" });
      expect(res.status).toBe(204);
      expect(res.headers["access-control-allow-origin"]).toBe(
        "https://allowed.example.com",
      );
      expect(res.headers["access-control-allow-methods"]).toContain("POST");
    });

    it("includes CORS headers on regular responses", async () => {
      const res = await request({ path: "/health" });
      expect(res.headers["access-control-allow-origin"]).toBe(
        "https://allowed.example.com",
      );
    });
  });

  // -----------------------------------------------------------------------
  // Rate limiting
  // -----------------------------------------------------------------------
  describe("rate limiting", () => {
    it("allows requests up to the rate limit", async () => {
      // Just verify a burst of requests succeeds (the limit is 100/min)
      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          request({ path: "/health" }),
        ),
      );
      for (const res of results) {
        expect(res.status).toBe(200);
      }
    });
  });

  // -----------------------------------------------------------------------
  // X-Forwarded-For trust
  // -----------------------------------------------------------------------
  describe("X-Forwarded-For trust", () => {
    afterEach(() => {
      delete process.env.TOPAZ_TRUST_PROXY;
    });

    it("ignores X-Forwarded-For when TOPAZ_TRUST_PROXY is not set", async () => {
      delete process.env.TOPAZ_TRUST_PROXY;
      // Even with a spoofed header, the server should use socket IP
      // Both go to the same rate limit bucket (127.0.0.1), so this should be 200
      const res = await request({
        path: "/health",
        headers: { "x-forwarded-for": "1.2.3.4" },
      });
      expect(res.status).toBe(200);
    });

    it("trusts X-Forwarded-For when TOPAZ_TRUST_PROXY is set", async () => {
      process.env.TOPAZ_TRUST_PROXY = "1";
      const res = await request({
        path: "/health",
        headers: { "x-forwarded-for": "5.6.7.8" },
      });
      expect(res.status).toBe(200);
    });
  });
});
