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
  const appPath = join(__dirname, "apps", "viewer.html");
  if (!existsSync(appPath)) {
    return "<html><body>Viewer not built. Run npm run build:app</body></html>";
  }
  return readFileSync(appPath, "utf-8");
}

const VIEWER_URI = "ui://topaz/viewer";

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

  // --- Resource: Before/After Viewer (MCP App) ---
  server.resource(
    "viewer",
    VIEWER_URI,
    {
      description: "Interactive before/after image comparison viewer",
      mimeType: "text/html;profile=mcp-app",
    },
    async () => ({
      contents: [
        {
          uri: VIEWER_URI,
          mimeType: "text/html;profile=mcp-app",
          text: getViewerHtml(),
        },
      ],
    }),
  );

  // --- Tool: enhance ---
  server.registerTool(
    "enhance",
    {
      title: "Enhance Image",
      description:
        "Enhance an image using Topaz Labs AI. Upscales, sharpens, and improves quality. Accepts a local file path or URL. If the user shares an image in the conversation without providing a path, ask them for the file path or a URL to the original image.",
      inputSchema: {
        image: z
          .string()
          .describe("Local file path (e.g. ~/Photos/image.jpg) or URL to the image. Ask the user for the path if not provided."),
        size: z
          .object({
            width: z.number().int().min(1).max(32000).optional(),
            height: z.number().int().min(1).max(32000).optional(),
            scale: z.number().min(0.1).max(16).optional(),
          })
          .optional()
          .describe(
            "Output size. {width, height} for exact, {width} or {height} for proportional, {scale} for multiplier. Blank auto-upscales to 2K.",
          ),
        model: z
          .string()
          .optional()
          .describe(
            "Model name. Defaults to Standard V2 if omitted. Options: Standard V2, Low Resolution V2, CGI, High Fidelity V2, Text Refine, Redefine, Recovery V2, Standard MAX, Wonder, Wonder 2, Bloom",
          ),
      },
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

  // --- Tool: compare (MCP App) ---
  server.registerTool(
    "compare",
    {
      title: "Compare Images",
      description:
        "Compare two images side-by-side with an interactive before/after slider viewer. Supports zoom, pan, and toggle views.",
      inputSchema: {
        before: z
          .string()
          .describe('File path or URL to the "before" image'),
        after: z
          .string()
          .describe('File path or URL to the "after" image'),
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
      _meta: {
        ui: { resourceUri: VIEWER_URI },
      },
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
