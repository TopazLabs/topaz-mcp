import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { submitEnhance, getStatus, downloadResult } from "./api/client.js";
import { VIDEO_MODELS, getDefaultModel } from "./api/models.js";
import type { VideoEnhanceRequest } from "./api/types.js";
import * as path from "node:path";
import * as os from "node:os";
import { validateReadPath, toolError } from "@topazlabs/shared";

export function createServer(): McpServer {
  const server = new McpServer({
    name: "@topazlabs/video-upscale",
    version: "0.1.0",
  });

  server.tool(
    "upscale",
    "Enhance and upscale a video using Topaz Labs AI. Submits an async job — use the status tool to check progress. Accepts a local file path or URL.",
    {
      video: z
        .string()
        .optional()
        .describe("Local file path to video"),
      url: z
        .string()
        .optional()
        .describe("URL to video (alternative to video)"),
      model: z
        .string()
        .optional()
        .describe(
          "Model name (e.g. Proteus, Gaia, Artemis). Auto-selects if omitted.",
        ),
      output_width: z
        .number()
        .int()
        .min(1)
        .max(7680)
        .optional()
        .describe("Output width in pixels"),
      output_height: z
        .number()
        .int()
        .min(1)
        .max(4320)
        .optional()
        .describe("Output height in pixels"),
      output_format: z
        .enum(["mp4", "mov", "mkv"])
        .optional()
        .describe("Output format (default: mp4)"),
    },
    async (params) => {
      try {
        if (!params.video && !params.url) {
          return toolError("Either video or url is required");
        }

        // Validate local file path if provided
        const validatedVideo = params.video
          ? validateReadPath(params.video)
          : undefined;

        const model = params.model ?? getDefaultModel();
        const req: VideoEnhanceRequest = {
          model,
          output_width: params.output_width,
          output_height: params.output_height,
          output_format: params.output_format ?? "mp4",
        };

        const { process_id } = await submitEnhance(
          validatedVideo,
          params.url,
          req,
        );

        return {
          content: [
            {
              type: "text" as const,
              text: [
                `✅ Video enhancement job submitted!`,
                `Model: ${model}`,
                `Process ID: ${process_id}`,
                ``,
                `Video processing is async and may take several minutes.`,
                `Use the \`status\` tool with this process_id to check progress.`,
              ].join("\n"),
            },
          ],
        };
      } catch (err) {
        return toolError(
          `Failed to submit job: ${err instanceof Error ? err.message : err}`,
        );
      }
    },
  );

  server.tool(
    "status",
    "Check the progress and status of a Topaz video processing job. If completed, downloads the result.",
    {
      process_id: z
        .string()
        .describe("Process ID from a previous job submission"),
      output_format: z
        .enum(["mp4", "mov", "mkv"])
        .optional()
        .default("mp4")
        .describe(
          "Expected output format (used for file extension when downloading)",
        ),
    },
    async (params) => {
      try {
        const status = await getStatus(params.process_id);

        const lines = [
          `Process ID: ${status.process_id}`,
          `Status: ${status.status}`,
        ];

        if (status.progress !== undefined) {
          lines.push(`Progress: ${Math.round(status.progress * 100)}%`);
        }
        if (status.eta_seconds !== undefined) {
          lines.push(`ETA: ${status.eta_seconds}s`);
        }
        if (status.error) {
          lines.push(`Error: ${status.error}`);
        }

        if (status.status === "Completed") {
          const ext = params.output_format ?? "mp4";
          const outputPath = path.join(
            os.tmpdir(),
            `topaz-video-${status.process_id}.${ext}`,
          );
          await downloadResult(status.process_id, outputPath);
          lines.push(`Output: ${outputPath}`);
        }

        // Return errors from the API as isError
        if (status.status === "Failed" || status.status === "Cancelled") {
          return toolError(lines.join("\n"));
        }

        return {
          content: [{ type: "text" as const, text: lines.join("\n") }],
        };
      } catch (err) {
        return toolError(
          `Failed to check status: ${err instanceof Error ? err.message : err}`,
        );
      }
    },
  );

  server.tool(
    "models",
    "List all available Topaz Labs AI video enhancement models.",
    {},
    async () => {
      const lines = VIDEO_MODELS.map(
        (m) => `  • **${m.name}** — ${m.description}`,
      );
      return {
        content: [
          {
            type: "text" as const,
            text: `**Available Video Models**\n${lines.join("\n")}`,
          },
        ],
      };
    },
  );

  return server;
}
