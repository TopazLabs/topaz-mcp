import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import http from "node:http";

async function fetchUrl(url: string, redirectCount = 0): Promise<Buffer> {
  if (redirectCount >= 5) {
    throw new Error("Too many redirects (max 5)");
  }
  return new Promise((resolve, reject) => {
    const mod = url.startsWith("https") ? https : http;
    mod.get(url, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        fetchUrl(res.headers.location, redirectCount + 1).then(resolve, reject);
        return;
      }
      if (res.statusCode && (res.statusCode < 200 || res.statusCode >= 300)) {
        reject(new Error(`HTTP error ${res.statusCode} fetching ${url}`));
        res.resume();
        return;
      }
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => resolve(Buffer.concat(chunks)));
      res.on("error", reject);
    }).on("error", reject);
  });
}

const PRESETS: Record<string, { width: number; height: number }> = {
  "instagram-square": { width: 1080, height: 1080 },
  "instagram-portrait": { width: 1080, height: 1350 },
  "instagram-story": { width: 1080, height: 1920 },
  "twitter": { width: 1600, height: 900 },
  "linkedin": { width: 1200, height: 627 },
  "facebook-cover": { width: 820, height: 312 },
  "youtube-thumbnail": { width: 1280, height: 720 },
  "4k": { width: 3840, height: 2160 },
  "8k": { width: 7680, height: 4320 },
  "1080p": { width: 1920, height: 1080 },
  "print-4x6": { width: 1800, height: 1200 },
  "print-8x10": { width: 3000, height: 2400 },
  "print-11x14": { width: 3300, height: 4200 },
};

const PRESET_NAMES = Object.keys(PRESETS);
const FIT_OPTIONS = ["cover", "contain", "fill", "inside", "outside"] as const;

export function createServer(): McpServer {
  const server = new McpServer({
    name: "@topaz/image-resize",
    version: "0.1.0",
  });

  server.tool(
    "resize",
    "Resize images with custom dimensions or social media presets (Instagram, Twitter, YouTube, print sizes, etc.)",
    {
      image: z.string().optional().describe("Path to source image"),
      url: z.string().optional().describe("URL to source image"),
      width: z.number().int().positive().optional().describe("Target width in pixels"),
      height: z.number().int().positive().optional().describe("Target height in pixels"),
      preset: z.enum(PRESET_NAMES as [string, ...string[]]).optional().describe("Size preset (e.g. instagram-square, twitter, 4k)"),
      fit: z.enum(FIT_OPTIONS).optional().default("cover").describe("Resize fit mode"),
      output: z.string().optional().describe("Output path"),
    },
    async ({ image, url, width, height, preset, fit, output }) => {
      let buffer: Buffer;
      let sourcePath: string | undefined;

      if (image) {
        sourcePath = path.resolve(image);
        buffer = await fs.promises.readFile(sourcePath);
      } else if (url) {
        buffer = await fetchUrl(url);
      } else {
        throw new Error("Either 'image' (path) or 'url' must be provided");
      }

      const metadata = await sharp(buffer).metadata();
      const origWidth = metadata.width ?? 0;
      const origHeight = metadata.height ?? 0;

      let targetWidth = width;
      let targetHeight = height;

      if (preset) {
        const p = PRESETS[preset];
        targetWidth = p.width;
        targetHeight = p.height;
      }

      if (!targetWidth && !targetHeight) {
        throw new Error("Provide width, height, or a preset");
      }

      const resized = await sharp(buffer)
        .resize(targetWidth, targetHeight, { fit: fit as keyof sharp.FitEnum })
        .toBuffer({ resolveWithObject: true });

      let outputPath: string;
      if (output) {
        outputPath = path.resolve(output);
      } else if (sourcePath) {
        const parsed = path.parse(sourcePath);
        const suffix = preset ?? `${resized.info.width}x${resized.info.height}`;
        outputPath = path.join(parsed.dir, `${parsed.name}_${suffix}${parsed.ext}`);
      } else {
        const ext = metadata.format ? `.${metadata.format}` : ".jpg";
        outputPath = path.resolve(`resized${ext}`);
      }

      await fs.promises.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.promises.writeFile(outputPath, resized.data);

      const result = {
        output: outputPath,
        originalDimensions: `${origWidth} × ${origHeight}`,
        newDimensions: `${resized.info.width} × ${resized.info.height}`,
        preset: preset ?? undefined,
        fit,
        fileSize: `${(resized.data.length / 1024).toFixed(1)} KB`,
      };

      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  return server;
}
