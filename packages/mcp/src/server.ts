import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { toolError } from "./lib/errors.js";
import { TopazClient } from "./api/client.js";
import { handleEnhance } from "./tools/enhance.js";
import { handleCompare } from "./tools/compare.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function getViewerHtml(): string {
  // In dist, apps/ is a sibling of the compiled server.js
  const appPath = join(__dirname, "apps", "viewer.html");
  if (!existsSync(appPath)) {
    return "<html><body>Viewer not built. Run npm run build:app</body></html>";
  }
  return readFileSync(appPath, "utf-8");
}

export function createServer(): McpServer {
  let client: TopazClient | undefined;

  function getClient(): TopazClient {
    if (!client) {
      const apiKey = process.env.TOPAZ_API_KEY;
      if (!apiKey) {
        throw new Error(
          "TOPAZ_API_KEY environment variable is required. Set it before making API calls.",
        );
      }
      client = new TopazClient({ apiKey });
    }
    return client;
  }

  const server = new McpServer(
    { name: "Topaz Labs", version: "0.1.0" },
    { capabilities: { tools: {}, resources: {} } },
  );

  // --- Resource: Before/After Viewer ---
  const viewerUri = "ui://topaz/viewer";

  server.resource(
    "viewer",
    viewerUri,
    {
      description: "Interactive before/after image comparison viewer",
      mimeType: "text/html",
    },
    async () => ({
      contents: [
        {
          uri: viewerUri,
          mimeType: "text/html",
          text: getViewerHtml(),
        },
      ],
    }),
  );

  // --- Tool: enhance ---
  server.tool(
    "enhance",
    "Enhance an image using Topaz Labs AI. Upscales, sharpens, and improves quality. IMPORTANT: For images provided in the conversation, you MUST pass the image as a base64 data URI (data:image/jpeg;base64,...). File paths only work for files on the user's local disk.",
    {
      image: z
        .string()
        .describe("The image to enhance. Use a base64 data URI (data:image/jpeg;base64,...) for images from the conversation. Use a file path or URL only when the user explicitly provides one."),
      size: z
        .object({
          width: z.number().int().min(1).max(32000).optional(),
          height: z.number().int().min(1).max(32000).optional(),
          scale: z.number().min(0.1).max(16).optional(),
        })
        .optional()
        .describe(
          "Output size. {width, height} for exact, {width} or {height} for proportional, {scale} for multiplier. Blank auto-upscales to 4K.",
        ),
      model: z
        .string()
        .optional()
        .describe(
          "Model name. Auto-selects if omitted (Wonder for small, Standard V2 for large). Options: Standard V2, Low Resolution V2, CGI, High Fidelity V2, Text Refine, Redefine, Recovery V2, Standard MAX, Wonder, Bloom",
        ),
    },
    async (params) => {
      try {
        return await handleEnhance(
          {
            image: params.image,
            size: params.size,
            model: params.model,
          },
          getClient(),
        );
      } catch (err) {
        return toolError(
          err instanceof Error ? err.message : String(err),
        );
      }
    },
  );

  // --- Tool: compare ---
  server.tool(
    "compare",
    "Compare two images side-by-side with an interactive before/after slider viewer. Supports zoom, pan, and toggle views.",
    {
      before: z
        .string()
        .describe('The "before" image. Use a base64 data URI for images from the conversation, or a file path/URL when explicitly provided.'),
      after: z
        .string()
        .describe('The "after" image. Use a base64 data URI for images from the conversation, or a file path/URL when explicitly provided.'),
      label_before: z
        .string()
        .optional()
        .default("Before")
        .describe("Label for the before image"),
      label_after: z
        .string()
        .optional()
        .default("After")
        .describe("Label for the after image"),
    },
    async (params) => {
      try {
        return await handleCompare({
          before: params.before,
          after: params.after,
          label_before: params.label_before,
          label_after: params.label_after,
        });
      } catch (err) {
        return toolError(
          err instanceof Error ? err.message : String(err),
        );
      }
    },
  );

  return server;
}
