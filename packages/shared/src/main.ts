/**
 * Entry-point factory — handles stdio vs HTTP transport selection,
 * configures path security, and starts the server.
 */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { startHttpServer } from "./http-server.js";
import { configurePathSecurity } from "./path-security.js";

/**
 * Create and start the MCP server in the appropriate transport mode.
 *
 * - If `--http` flag or `PORT` env var is set → HTTP mode (strict path security)
 * - Otherwise → stdio mode (CWD + temp allowed)
 */
export async function createMain(
  createServer: () => McpServer,
): Promise<void> {
  const httpMode = process.argv.includes("--http") || !!process.env.PORT;

  if (httpMode) {
    configurePathSecurity({ mode: "http" });
    await startHttpServer({ createServer });
  } else {
    configurePathSecurity({ mode: "stdio" });
    const server = createServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);
  }
}
