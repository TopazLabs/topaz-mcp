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

const FORMATS = ["jpeg", "png", "webp", "tiff", "avif"] as const;
type OutputFormat = typeof FORMATS[number];

export function createServer(): McpServer {
  const server = new McpServer({
    name: "@topaz/image-convert",
    version: "0.1.0",
  });

  server.tool(
    "convert",
    "Convert images between formats (jpeg, png, webp, tiff, avif). Supports heic, heif, gif, raw input.",
    {
      image: z.string().optional().describe("Path to source image"),
      url: z.string().optional().describe("URL to source image"),
      format: z.enum(FORMATS).describe("Target format"),
      quality: z.number().int().min(1).max(100).optional().describe("Compression quality (1-100, for lossy formats)"),
      output: z.string().optional().describe("Output path (defaults to same dir, new extension)"),
    },
    async ({ image, url, format, quality, output }) => {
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

      const beforeSize = buffer.length;

      let pipeline = sharp(buffer);

      const formatOptions: Record<string, unknown> = {};
      if (quality !== undefined) {
        formatOptions.quality = quality;
      }

      pipeline = pipeline.toFormat(format as keyof sharp.FormatEnum, formatOptions);

      const ext = format === "jpeg" ? "jpg" : format;
      let outputPath: string;
      if (output) {
        outputPath = path.resolve(output);
      } else if (sourcePath) {
        const parsed = path.parse(sourcePath);
        outputPath = path.join(parsed.dir, `${parsed.name}.${ext}`);
      } else {
        outputPath = path.resolve(`converted.${ext}`);
      }

      const outputBuffer = await pipeline.toBuffer();
      await fs.promises.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.promises.writeFile(outputPath, outputBuffer);

      const afterSize = outputBuffer.length;

      const result = {
        output: outputPath,
        format,
        beforeSize: `${(beforeSize / 1024).toFixed(1)} KB`,
        afterSize: `${(afterSize / 1024).toFixed(1)} KB`,
        ratio: `${((afterSize / beforeSize) * 100).toFixed(1)}%`,
      };

      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  return server;
}
