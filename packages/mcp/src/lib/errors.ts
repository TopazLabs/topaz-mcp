/**
 * Shared MCP tool result helpers.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/** Create a standard MCP error tool result with isError: true */
export function toolError(message: string): CallToolResult {
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}
