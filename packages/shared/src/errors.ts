/**
 * Shared MCP tool result helpers.
 */

export interface ToolResult {
  [key: string]: unknown;
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

/** Create a standard MCP error tool result with isError: true */
export function toolError(message: string): ToolResult {
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}

/** Create a standard MCP success tool result */
export function toolResult(text: string): ToolResult {
  return {
    content: [{ type: "text", text }],
  };
}
