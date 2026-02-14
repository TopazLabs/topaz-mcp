import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { handleUpscale } from "./tools/upscale.js";
import { handleDenoise } from "./tools/denoise.js";
import { handleSharpen } from "./tools/sharpen.js";
import { handleStatus } from "./tools/status.js";
import { handleModels } from "./tools/models.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function getConfigHtml(): string {
  const appPath = join(__dirname, "apps", "config.html");
  if (!existsSync(appPath)) {
    throw new Error(`Config HTML not found at ${appPath}`);
  }
  return readFileSync(appPath, "utf-8");
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "@topaz/image-upscale",
    version: "0.1.0",
  });

  // Register Enhancement Configurator UI as a resource
  server.resource(
    "enhance-config",
    "ui://enhance/config",
    {
      description: "Interactive Enhancement Configurator UI for configuring upscale parameters",
      mimeType: "text/html",
    },
    async () => ({
      contents: [
        {
          uri: "ui://enhance/config",
          mimeType: "text/html",
          text: getConfigHtml(),
        },
      ],
    }),
  );

  server.tool(
    "upscale",
    "Enhance and upscale an image using Topaz Labs AI. Supports face enhancement, sharpening, denoising, and creative generation. Accepts a local file path or URL.",
    {
      image: z.string().optional().describe("Local file path to image"),
      url: z.string().optional().describe("URL to image (alternative to image)"),
      model: z.string().optional().describe("Model name. Auto-selects if omitted."),
      output_width: z.number().int().min(1).max(32000).optional().describe("Output width in pixels"),
      output_height: z.number().int().min(1).max(32000).optional().describe("Output height in pixels"),
      output_format: z.enum(["jpeg", "png", "tiff"]).optional().describe("Output format (default: png)"),
      face_enhancement: z.boolean().optional().describe("Enable face enhancement"),
      sharpen: z.number().min(0).max(1).optional().describe("Sharpen strength 0-1"),
      denoise: z.number().min(0).max(1).optional().describe("Denoise strength 0-1"),
      creativity: z.number().int().min(1).max(6).optional().describe("Creativity level 1-6 (generative models)"),
      prompt: z.string().optional().describe("Text prompt (generative models)"),
    },
    async (params) => {
      if (!params.image && !params.url) {
        return { content: [{ type: "text", text: "Error: Either image or url is required" }] };
      }
      const result = await handleUpscale(params as Parameters<typeof handleUpscale>[0]);
      return { content: [{ type: "text", text: result }] };
    },
  );

  server.tool(
    "denoise",
    "Remove noise from an image using dedicated Topaz Labs AI denoise models. Best for high-ISO, low-light, or grainy photos.",
    {
      image: z.string().optional().describe("Local file path to image"),
      url: z.string().optional().describe("URL to image (alternative to image)"),
      model: z.enum(["Normal", "Strong", "Extreme", "Nyx High Fidelity"]).describe("Denoise model"),
      output_format: z.enum(["jpeg", "png", "tiff"]).optional().describe("Output format (default: png)"),
    },
    async (params) => {
      if (!params.image && !params.url) {
        return { content: [{ type: "text", text: "Error: Either image or url is required" }] };
      }
      const result = await handleDenoise(params as Parameters<typeof handleDenoise>[0]);
      return { content: [{ type: "text", text: result }] };
    },
  );

  server.tool(
    "sharpen",
    "Sharpen or deblur an image using dedicated Topaz Labs AI sharpen models. Corrects lens blur, motion blur, and general softness.",
    {
      image: z.string().optional().describe("Local file path to image"),
      url: z.string().optional().describe("URL to image (alternative to image)"),
      model: z.enum(["Standard", "Strong", "Lens Blur", "Motion Blur"]).describe("Sharpen model"),
      output_format: z.enum(["jpeg", "png", "tiff"]).optional().describe("Output format (default: png)"),
    },
    async (params) => {
      if (!params.image && !params.url) {
        return { content: [{ type: "text", text: "Error: Either image or url is required" }] };
      }
      const result = await handleSharpen(params as Parameters<typeof handleSharpen>[0]);
      return { content: [{ type: "text", text: result }] };
    },
  );

  server.tool(
    "status",
    "Check the progress and status of a Topaz image processing job.",
    {
      process_id: z.string().describe("Process ID from a previous job submission"),
    },
    async (params) => {
      const result = await handleStatus(params);
      return { content: [{ type: "text", text: result }] };
    },
  );

  server.tool(
    "models",
    "List all available Topaz Labs AI models with descriptions and supported parameters.",
    {},
    async () => {
      const result = await handleModels();
      return { content: [{ type: "text", text: result }] };
    },
  );

  // --- Prompts ---

  server.prompt(
    "enhance-photo",
    "Guided photo enhancement — analyzes the image and picks the best model and settings",
    () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: "Enhance this photo using the Topaz Labs API. Analyze the image to determine the best model and settings, then process it.",
          },
        },
      ],
    }),
  );

  server.prompt(
    "restore-old",
    "Restore an old or damaged photo with AI enhancement and face recovery",
    () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: "Restore this old or damaged photo. Use the Recovery V2 model with face enhancement enabled.",
          },
        },
      ],
    }),
  );

  server.prompt(
    "upscale-art",
    "Upscale digital artwork or illustrations while preserving artistic style",
    () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: "Upscale this digital artwork. Use the CGI model to preserve the artistic style.",
          },
        },
      ],
    }),
  );

  return server;
}
