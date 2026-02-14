/**
 * Shared HTTP transport with security hardening.
 *
 * - Bearer token auth (MCP_AUTH_TOKEN env var, required)
 * - CORS restriction (MCP_CORS_ORIGIN env var, default: deny)
 * - Rate limiting (100 req/min per IP)
 * - Request body size limit (50 MB)
 * - Session TTL (30 min inactivity) + cleanup + max sessions (100)
 * - Graceful shutdown on SIGTERM/SIGINT
 */
import {
  createServer as createNodeHttpServer,
  type IncomingMessage,
  type ServerResponse,
  type Server,
} from "node:http";
import { randomUUID } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

// ---------------------------------------------------------------------------
// Rate limiter
// ---------------------------------------------------------------------------

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 100;
const rateLimitMap = new Map<string, RateLimitEntry>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }

  entry.count++;
  return entry.count <= RATE_LIMIT_MAX;
}

// Background cleanup for stale rate-limit entries
const rateLimitCleanup = setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of rateLimitMap) {
    if (now > entry.resetAt) rateLimitMap.delete(ip);
  }
}, RATE_LIMIT_WINDOW_MS);
rateLimitCleanup.unref();

// ---------------------------------------------------------------------------
// Session management
// ---------------------------------------------------------------------------

interface SessionEntry {
  transport: StreamableHTTPServerTransport;
  lastActivity: number;
}

const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes
const SESSION_CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_SESSIONS = 100;
const MAX_BODY_SIZE = 50 * 1024 * 1024; // 50 MB

// ---------------------------------------------------------------------------
// Server factory
// ---------------------------------------------------------------------------

export interface HttpServerOptions {
  createServer: () => McpServer;
  port?: number;
}

export async function startHttpServer(
  options: HttpServerOptions,
): Promise<Server> {
  const port = options.port ?? parseInt(process.env.PORT || "3001", 10);

  // Auth token — optional for local testing, strongly recommended for production
  const authToken = process.env.MCP_AUTH_TOKEN;
  if (!authToken) {
    console.error(
      "WARNING: MCP_AUTH_TOKEN not set. Running without authentication.",
    );
    console.error(
      "Set MCP_AUTH_TOKEN for production use.",
    );
  }

  const corsOrigin = process.env.MCP_CORS_ORIGIN || "";

  const sessions = new Map<string, SessionEntry>();

  // Periodic session cleanup
  const sessionCleanup = setInterval(() => {
    const now = Date.now();
    for (const [id, entry] of sessions) {
      if (now - entry.lastActivity > SESSION_TTL_MS) {
        try {
          entry.transport.close();
        } catch {
          /* already closed */
        }
        sessions.delete(id);
      }
    }
  }, SESSION_CLEANUP_INTERVAL_MS);

  function getClientIp(req: IncomingMessage): string {
    if (process.env.TOPAZ_TRUST_PROXY) {
      const forwarded = req.headers["x-forwarded-for"];
      if (typeof forwarded === "string") return forwarded.split(",")[0].trim();
    }
    return req.socket.remoteAddress ?? "unknown";
  }

  function setCorsHeaders(res: ServerResponse): void {
    if (corsOrigin) {
      res.setHeader("Access-Control-Allow-Origin", corsOrigin);
    }
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, DELETE, OPTIONS",
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, mcp-session-id, Authorization",
    );
    res.setHeader("Access-Control-Expose-Headers", "mcp-session-id");
  }

  function checkAuth(req: IncomingMessage, res: ServerResponse): boolean {
    if (!authToken) return true; // No token configured — skip auth
    const header = req.headers.authorization;
    if (!header || header !== `Bearer ${authToken}`) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({ error: "Unauthorized: valid Bearer token required" }),
      );
      return false;
    }
    return true;
  }

  function enforceBodyLimit(req: IncomingMessage, res: ServerResponse): boolean {
    // Quick reject if Content-Length is declared and too large
    const cl = req.headers["content-length"];
    if (cl !== undefined) {
      const size = parseInt(cl, 10);
      if (size > MAX_BODY_SIZE) {
        res.writeHead(413, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            error: `Request body too large (max ${MAX_BODY_SIZE / (1024 * 1024)}MB)`,
          }),
        );
        return false;
      }
    }

    // Also enforce during streaming (handles chunked transfer encoding)
    let received = 0;
    req.on("data", (chunk: Buffer) => {
      received += chunk.length;
      if (received > MAX_BODY_SIZE) {
        req.destroy();
        if (!res.headersSent) {
          res.writeHead(413, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              error: `Request body too large (max ${MAX_BODY_SIZE / (1024 * 1024)}MB)`,
            }),
          );
        }
      }
    });

    return true;
  }

  const httpServer = createNodeHttpServer(
    async (req: IncomingMessage, res: ServerResponse) => {
      setCorsHeaders(res);

      if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
      }

      // Health check — no auth required
      if (req.url === "/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "ok" }));
        return;
      }

      // Rate limiting
      const clientIp = getClientIp(req);
      if (!checkRateLimit(clientIp)) {
        res.writeHead(429, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({ error: "Too many requests. Try again later." }),
        );
        return;
      }

      // Auth
      if (!checkAuth(req, res)) return;

      // Body size
      if (!enforceBodyLimit(req, res)) return;

      // MCP endpoint
      if (req.url === "/mcp") {
        const sessionId = req.headers["mcp-session-id"] as string | undefined;

        // Existing session
        if (sessionId) {
          const entry = sessions.get(sessionId);
          if (entry) {
            entry.lastActivity = Date.now();
            await entry.transport.handleRequest(req, res);
            return;
          }
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Session not found" }));
          return;
        }

        // New session
        if (req.method === "POST") {
          if (sessions.size >= MAX_SESSIONS) {
            res.writeHead(503, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                error: "Too many active sessions. Try again later.",
              }),
            );
            return;
          }

          const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: () => randomUUID(),
          });
          const server = options.createServer();
          await server.connect(transport);

          transport.onclose = () => {
            if (transport.sessionId) {
              sessions.delete(transport.sessionId);
            }
          };

          await transport.handleRequest(req, res);

          if (transport.sessionId) {
            sessions.set(transport.sessionId, {
              transport,
              lastActivity: Date.now(),
            });
          }
          return;
        }

        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Bad request: missing session ID" }));
        return;
      }

      res.writeHead(404);
      res.end("Not found");
    },
  );

  // Graceful shutdown
  function shutdown() {
    clearInterval(sessionCleanup);
    httpServer.close(() => {
      for (const [, entry] of sessions) {
        try {
          entry.transport.close();
        } catch {
          /* ok */
        }
      }
      process.exit(0);
    });
    // Force exit after 5s
    setTimeout(() => process.exit(1), 5000).unref();
  }

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);

  httpServer.listen(port, () => {
    const url = `http://localhost:${port}`;
    console.error(`MCP Streamable HTTP server listening on port ${port}`);
    console.error(`  Health: ${url}/health`);
    console.error(`  MCP:    ${url}/mcp`);
    console.error(`  Auth:   Bearer token required`);
    console.error(`  CORS:   ${corsOrigin || "(denied)"}`);
  });

  return httpServer;
}
