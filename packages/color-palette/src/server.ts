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

async function loadImage(source: string): Promise<Buffer> {
  if (source.startsWith("http://") || source.startsWith("https://")) {
    return fetchUrl(source);
  }
  return fs.promises.readFile(path.resolve(source));
}

// Simple color name mapping
function getColorName(r: number, g: number, b: number): string {
  const names: Array<{ name: string; r: number; g: number; b: number }> = [
    { name: "black", r: 0, g: 0, b: 0 },
    { name: "white", r: 255, g: 255, b: 255 },
    { name: "red", r: 255, g: 0, b: 0 },
    { name: "green", r: 0, g: 128, b: 0 },
    { name: "blue", r: 0, g: 0, b: 255 },
    { name: "yellow", r: 255, g: 255, b: 0 },
    { name: "cyan", r: 0, g: 255, b: 255 },
    { name: "magenta", r: 255, g: 0, b: 255 },
    { name: "orange", r: 255, g: 165, b: 0 },
    { name: "pink", r: 255, g: 192, b: 203 },
    { name: "purple", r: 128, g: 0, b: 128 },
    { name: "brown", r: 139, g: 69, b: 19 },
    { name: "gray", r: 128, g: 128, b: 128 },
    { name: "dark gray", r: 64, g: 64, b: 64 },
    { name: "light gray", r: 192, g: 192, b: 192 },
    { name: "navy", r: 0, g: 0, b: 128 },
    { name: "teal", r: 0, g: 128, b: 128 },
    { name: "olive", r: 128, g: 128, b: 0 },
    { name: "maroon", r: 128, g: 0, b: 0 },
    { name: "forest green", r: 34, g: 139, b: 34 },
    { name: "sky blue", r: 135, g: 206, b: 235 },
    { name: "coral", r: 255, g: 127, b: 80 },
    { name: "salmon", r: 250, g: 128, b: 114 },
    { name: "gold", r: 255, g: 215, b: 0 },
    { name: "lavender", r: 230, g: 230, b: 250 },
    { name: "beige", r: 245, g: 245, b: 220 },
    { name: "mint", r: 189, g: 252, b: 201 },
    { name: "peach", r: 255, g: 218, b: 185 },
    { name: "crimson", r: 220, g: 20, b: 60 },
    { name: "indigo", r: 75, g: 0, b: 130 },
    { name: "tan", r: 210, g: 180, b: 140 },
  ];

  let closest = names[0];
  let minDist = Infinity;
  for (const c of names) {
    const d = (r - c.r) ** 2 + (g - c.g) ** 2 + (b - c.b) ** 2;
    if (d < minDist) {
      minDist = d;
      closest = c;
    }
  }
  return closest.name;
}

function rgbToHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

// Relative luminance for contrast ratio
function luminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function suggestTextColor(r: number, g: number, b: number): string {
  const lum = luminance(r, g, b);
  // Contrast ratio with white vs black
  const contrastWhite = (1.05) / (lum + 0.05);
  const contrastBlack = (lum + 0.05) / 0.05;
  return contrastWhite > contrastBlack ? "white" : "black";
}

// Simple k-means clustering
interface Pixel { r: number; g: number; b: number }
interface Cluster { center: Pixel; pixels: Pixel[] }

function kMeans(pixels: Pixel[], k: number, iterations: number = 20): Cluster[] {
  // Initialize centers using evenly spaced pixels
  const step = Math.max(1, Math.floor(pixels.length / k));
  const centers: Pixel[] = [];
  for (let i = 0; i < k; i++) {
    centers.push({ ...pixels[Math.min(i * step, pixels.length - 1)] });
  }

  let clusters: Cluster[] = [];

  for (let iter = 0; iter < iterations; iter++) {
    clusters = centers.map((c) => ({ center: c, pixels: [] }));

    // Assign pixels to nearest center
    for (const p of pixels) {
      let minDist = Infinity;
      let best = 0;
      for (let i = 0; i < centers.length; i++) {
        const d = (p.r - centers[i].r) ** 2 + (p.g - centers[i].g) ** 2 + (p.b - centers[i].b) ** 2;
        if (d < minDist) { minDist = d; best = i; }
      }
      clusters[best].pixels.push(p);
    }

    // Update centers
    let converged = true;
    for (let i = 0; i < k; i++) {
      if (clusters[i].pixels.length === 0) continue;
      const avg = { r: 0, g: 0, b: 0 };
      for (const p of clusters[i].pixels) {
        avg.r += p.r; avg.g += p.g; avg.b += p.b;
      }
      const n = clusters[i].pixels.length;
      const newCenter = {
        r: Math.round(avg.r / n),
        g: Math.round(avg.g / n),
        b: Math.round(avg.b / n),
      };
      if (newCenter.r !== centers[i].r || newCenter.g !== centers[i].g || newCenter.b !== centers[i].b) {
        converged = false;
      }
      centers[i] = newCenter;
    }
    if (converged) break;
  }

  return clusters.filter((c) => c.pixels.length > 0);
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "@topaz/color-palette",
    version: "0.1.0",
  });

  server.tool(
    "palette",
    "Extract dominant colors and generate a palette from an image",
    {
      image: z.string().describe("Path or URL to the image"),
      count: z.number().int().min(1).max(20).default(6).describe("Number of colors to extract"),
      format: z.enum(["hex", "rgb", "hsl"]).default("hex").describe("Color format for output"),
    },
    async ({ image, count, format }) => {
      const buf = await loadImage(image);

      // Resize to 64x64 for fast processing
      const raw = await sharp(buf)
        .resize(64, 64, { fit: "cover" })
        .removeAlpha()
        .raw()
        .toBuffer();

      const pixels: Pixel[] = [];
      for (let i = 0; i < raw.length; i += 3) {
        pixels.push({ r: raw[i], g: raw[i + 1], b: raw[i + 2] });
      }

      const clusters = kMeans(pixels, count);
      const totalPixels = pixels.length;

      // Sort by cluster size (most dominant first)
      clusters.sort((a, b) => b.pixels.length - a.pixels.length);

      const colors = clusters.map((cluster) => {
        const { r, g, b } = cluster.center;
        const hex = rgbToHex(r, g, b);
        const hsl = rgbToHsl(r, g, b);
        const coverage = Math.round((cluster.pixels.length / totalPixels) * 10000) / 100;

        const entry: Record<string, unknown> = {
          hex,
          rgb: { r, g, b },
          name: getColorName(r, g, b),
          coverage: `${coverage}%`,
          suggestedTextColor: suggestTextColor(r, g, b),
        };

        if (format === "hsl") {
          entry.hsl = hsl;
        }

        return entry;
      });

      // Overall brightness & saturation from all pixels
      let totalBrightness = 0;
      let totalSaturation = 0;
      for (const p of pixels) {
        const hsl = rgbToHsl(p.r, p.g, p.b);
        totalBrightness += hsl.l;
        totalSaturation += hsl.s;
      }
      const avgBrightness = totalBrightness / totalPixels;
      const avgSaturation = totalSaturation / totalPixels;

      const brightness = avgBrightness < 33 ? "dark" : avgBrightness < 66 ? "medium" : "light";
      const saturation = avgSaturation < 25 ? "muted" : avgSaturation < 55 ? "moderate" : "vibrant";

      const result = {
        colors,
        overall: { brightness, saturation },
      };

      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  return server;
}
