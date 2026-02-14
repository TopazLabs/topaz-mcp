#!/usr/bin/env node
import {
  createServer as createNodeHttpServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { randomUUID } from "node:crypto";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer } from "./server.js";

async function main() {
  const httpMode = process.argv.includes("--http") || !!process.env.PORT;

  if (httpMode) {
    await startHttpServer();
  } else {
    const server = createServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);
  }
}

async function startHttpServer() {
  const port = parseInt(process.env.PORT || "3001", 10);
  const sessions = new Map<string, StreamableHTTPServerTransport>();

  const httpServer = createNodeHttpServer(
    async (req: IncomingMessage, res: ServerResponse) => {
      // CORS headers for browser-based MCP clients
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, DELETE, OPTIONS",
      );
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, mcp-session-id",
      );
      res.setHeader("Access-Control-Expose-Headers", "mcp-session-id");

      if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
      }

      // Health check
      if (req.url === "/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "ok" }));
        return;
      }

      // MCP Streamable HTTP endpoint
      if (req.url === "/mcp") {
        const sessionId = req.headers["mcp-session-id"] as string | undefined;

        // Route to existing session
        if (sessionId) {
          const transport = sessions.get(sessionId);
          if (transport) {
            await transport.handleRequest(req, res);
            return;
          }
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Session not found" }));
          return;
        }

        // New session (initialization)
        if (req.method === "POST") {
          const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: () => randomUUID(),
          });
          const server = createServer();
          await server.connect(transport);

          transport.onclose = () => {
            if (transport.sessionId) {
              sessions.delete(transport.sessionId);
            }
          };

          await transport.handleRequest(req, res);

          if (transport.sessionId) {
            sessions.set(transport.sessionId, transport);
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

  httpServer.listen(port, () => {
    const url = `http://localhost:${port}`;
    console.error(`MCP Streamable HTTP server listening on port ${port}`);
    console.error(`  Health: ${url}/health`);
    console.error(`  MCP:    ${url}/mcp`);
  });
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
