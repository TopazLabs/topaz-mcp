import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { toolError } from "./lib/errors.js";
import { TopazClient } from "./api/client.js";
import { handleEnhance } from "./tools/enhance.js";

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
    { name: "Topaz Labs", version: "0.1.7" },
    { capabilities: { tools: {} } },
  );

  // --- Tool: enhance ---
  server.registerTool(
    "image-enhance",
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
            "Model name. Defaults to Standard V2 if omitted. Options: Standard V2, Low Resolution V2, CGI, High Fidelity V2, Redefine, Recover 3, Standard MAX, Wonder 2",
          ),
      },
    },
    async (params, extra) => {
      try {
        return await handleEnhance(
          {
            image: params.image,
            size: params.size,
            model: params.model,
          },
          getClient(),
          (progress, total) => {
            extra.sendNotification({
              method: "notifications/progress",
              params: { progressToken: 0, progress, total },
            });
          },
        );
      } catch (err) {
        return toolError(
          err instanceof Error ? err.message : String(err),
        );
      }
    },
  );

  return server;
}
