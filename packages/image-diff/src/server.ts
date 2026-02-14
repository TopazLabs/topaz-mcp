import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import http from "node:http";
import os from "node:os";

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

async function loadImage(source: string): Promise<Buffer> {
  if (source.startsWith("http://") || source.startsWith("https://")) {
    return fetchUrl(source);
  }
  return fs.promises.readFile(path.resolve(source));
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "@topaz/image-diff",
    version: "0.1.0",
  });

  server.tool(
    "diff",
    "Pixel-level image comparison — compares two images and generates a diff visualization",
    {
      image_a: z.string().describe("Path or URL to the first image"),
      image_b: z.string().describe("Path or URL to the second image"),
      threshold: z.number().min(0).max(1).default(0.1).describe("Color distance threshold (0-1) for marking a pixel as different"),
      output: z.string().optional().describe("Path to save the diff visualization image"),
    },
    async ({ image_a, image_b, threshold, output }) => {
      const [bufA, bufB] = await Promise.all([loadImage(image_a), loadImage(image_b)]);

      const imgA = sharp(bufA).removeAlpha().ensureAlpha();
      const imgB = sharp(bufB).removeAlpha().ensureAlpha();

      const metaA = await sharp(bufA).metadata();
      const metaB = await sharp(bufB).metadata();

      const widthA = metaA.width ?? 0;
      const heightA = metaA.height ?? 0;
      const widthB = metaB.width ?? 0;
      const heightB = metaB.height ?? 0;

      if (widthA !== widthB || heightA !== heightB) {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              error: "Image dimensions do not match",
              image_a: { width: widthA, height: heightA },
              image_b: { width: widthB, height: heightB },
            }, null, 2),
          }],
          isError: true,
        };
      }

      const width = widthA;
      const height = heightA;

      // Get raw RGBA pixel data
      const rawA = await sharp(bufA).ensureAlpha().raw().toBuffer();
      const rawB = await sharp(bufB).ensureAlpha().raw().toBuffer();

      const totalPixels = width * height;
      const diffPixels = Buffer.alloc(width * height * 4);
      let differentCount = 0;
      const maxDist = Math.sqrt(3) * 255; // max possible RGB distance
      const thresholdDist = threshold * maxDist;

      for (let i = 0; i < totalPixels; i++) {
        const offset = i * 4;
        const rA = rawA[offset], gA = rawA[offset + 1], bA = rawA[offset + 2];
        const rB = rawB[offset], gB = rawB[offset + 1], bB = rawB[offset + 2];

        const dr = rA - rB;
        const dg = gA - gB;
        const db = bA - bB;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);

        if (dist > thresholdDist) {
          differentCount++;
          // Magenta overlay for different pixels
          diffPixels[offset] = 255;     // R
          diffPixels[offset + 1] = 0;   // G
          diffPixels[offset + 2] = 255; // B
          diffPixels[offset + 3] = 255; // A
        } else {
          // Dimmed version of original for matching pixels
          diffPixels[offset] = Math.round(rA * 0.3);
          diffPixels[offset + 1] = Math.round(gA * 0.3);
          diffPixels[offset + 2] = Math.round(bA * 0.3);
          diffPixels[offset + 3] = 255;
        }
      }

      const similarity = ((totalPixels - differentCount) / totalPixels) * 100;

      // Save diff image
      const outputPath = output
        ? path.resolve(output)
        : path.join(os.tmpdir(), `diff-${Date.now()}.png`);

      await sharp(diffPixels, { raw: { width, height, channels: 4 } })
        .png()
        .toFile(outputPath);

      const result = {
        totalPixels,
        differentPixels: differentCount,
        similarityPercent: Math.round(similarity * 100) / 100,
        diffImage: outputPath,
        dimensions: { width, height },
      };

      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  return server;
}
