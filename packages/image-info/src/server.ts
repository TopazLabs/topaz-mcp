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

async function getBuffer(image?: string, url?: string): Promise<{ buffer: Buffer; filePath?: string }> {
  if (image) {
    const resolved = path.resolve(image);
    const buffer = await fs.promises.readFile(resolved);
    return { buffer, filePath: resolved };
  }
  if (url) {
    const buffer = await fetchUrl(url);
    return { buffer };
  }
  throw new Error("Either 'image' (path) or 'url' must be provided");
}

function estimateNoiseLevel(stats: sharp.Stats): number {
  // Use average standard deviation across channels as a simple noise proxy
  const avgStdDev = stats.channels.reduce((sum, ch) => sum + ch.stdev, 0) / stats.channels.length;
  // Normalize to 0-100 scale (rough heuristic)
  return Math.min(100, Math.round(avgStdDev * 100 / 80));
}

function estimateQuality(metadata: sharp.Metadata, fileSize: number): string | undefined {
  if (metadata.format !== "jpeg") return undefined;
  const pixels = (metadata.width ?? 0) * (metadata.height ?? 0);
  if (pixels === 0) return undefined;
  const bpp = (fileSize * 8) / pixels;
  if (bpp > 4) return "high (95-100)";
  if (bpp > 2) return "good (80-94)";
  if (bpp > 1) return "medium (60-79)";
  if (bpp > 0.5) return "low (30-59)";
  return "very low (<30)";
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "@topaz/image-info",
    version: "0.1.0",
  });

  server.tool(
    "info",
    "Deep image metadata analysis — dimensions, format, EXIF, ICC profile, noise estimate, and more",
    {
      image: z.string().optional().describe("Path to the image file"),
      url: z.string().optional().describe("URL to the image"),
    },
    async ({ image, url }) => {
      const { buffer, filePath } = await getBuffer(image, url);
      const instance = sharp(buffer);
      const metadata = await instance.metadata();
      const stats = await instance.stats();
      const fileSize = buffer.length;

      const width = metadata.width ?? 0;
      const height = metadata.height ?? 0;
      const megapixels = Math.round((width * height) / 1_000_000 * 100) / 100;

      const exif: Record<string, unknown> = {};
      if (metadata.exif) {
        try {
          // sharp provides raw EXIF buffer; parse basic IFD0 tags
          // For full EXIF, we do a best-effort extraction from metadata
          exif.hasExif = true;
        } catch {
          exif.hasExif = false;
        }
      }

      const result: Record<string, unknown> = {
        source: filePath ?? url,
        dimensions: `${width} × ${height}`,
        megapixels,
        format: metadata.format,
        colorSpace: metadata.space,
        bitDepth: metadata.depth,
        channels: metadata.channels,
        fileSize: `${(fileSize / 1024).toFixed(1)} KB (${fileSize} bytes)`,
        hasAlpha: metadata.hasAlpha,
        orientation: metadata.orientation,
        density: metadata.density ? `${metadata.density} DPI` : undefined,
        isProgressive: metadata.isProgressive,
        pages: metadata.pages,
        iccProfile: metadata.icc ? {
          present: true,
          size: `${metadata.icc.length} bytes`,
          description: metadata.icc.length > 0 ? "ICC profile embedded" : undefined,
        } : { present: false },
        exif: metadata.exif ? { present: true, size: `${metadata.exif.length} bytes` } : { present: false },
        xmp: metadata.xmp ? { present: true, size: `${metadata.xmp.length} bytes` } : { present: false },
        estimatedNoiseLevel: estimateNoiseLevel(stats),
        compressionQualityEstimate: estimateQuality(metadata, fileSize),
        channelStats: stats.channels.map((ch, i) => ({
          channel: i,
          min: ch.min,
          max: ch.max,
          mean: Math.round(ch.mean * 100) / 100,
          stdev: Math.round(ch.stdev * 100) / 100,
        })),
      };

      // Remove undefined values
      const cleaned = JSON.parse(JSON.stringify(result));

      return {
        content: [{ type: "text", text: JSON.stringify(cleaned, null, 2) }],
      };
    }
  );

  return server;
}
