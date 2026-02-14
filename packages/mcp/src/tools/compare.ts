import { readFileSync, existsSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { validateReadPath } from "../lib/path-security.js";
import { loadImage } from "../lib/fetch-url.js";

/** Maximum image size in bytes before we resize for the comparison viewer */
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const __dirname = dirname(fileURLToPath(import.meta.url));

function getViewerHtml(): string {
  const appPath = join(__dirname, "..", "apps", "viewer.html");
  if (!existsSync(appPath)) {
    // Fallback to dist/apps path
    const distPath = join(__dirname, "apps", "viewer.html");
    if (!existsSync(distPath)) {
      return "<html><body>Viewer not built. Run npm run build:app</body></html>";
    }
    return readFileSync(distPath, "utf-8");
  }
  return readFileSync(appPath, "utf-8");
}

function isUrl(s: string): boolean {
  return /^https?:\/\//i.test(s);
}

function mimeForExt(ext: string): string {
  const map: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".tiff": "image/tiff",
    ".tif": "image/tiff",
    ".gif": "image/gif",
    ".bmp": "image/bmp",
  };
  return map[ext.toLowerCase()] ?? "image/png";
}

/**
 * Ensure a buffer is within the size limit. If it exceeds MAX_IMAGE_BYTES,
 * progressively resize it down until it fits, outputting as JPEG for
 * efficient compression.
 */
async function enforceImageSizeLimit(buf: Buffer): Promise<{ buffer: Buffer; mime: string }> {
  if (buf.length <= MAX_IMAGE_BYTES) {
    return { buffer: buf, mime: "" }; // mime="" signals: use the original mime
  }

  // Resize down iteratively — halve the dimensions each step
  let img = sharp(buf);
  const meta = await img.metadata();
  let width = meta.width ?? 4000;
  let height = meta.height ?? 4000;

  // Start by trying a JPEG conversion at current size
  let result = await img.jpeg({ quality: 85 }).toBuffer();
  if (result.length <= MAX_IMAGE_BYTES) {
    return { buffer: result, mime: "image/jpeg" };
  }

  // Progressively halve until it fits (max 4 iterations = 1/16th size)
  for (let i = 0; i < 4 && result.length > MAX_IMAGE_BYTES; i++) {
    width = Math.round(width / 2);
    height = Math.round(height / 2);
    img = sharp(buf).resize(width, height, { fit: "inside" });
    result = await img.jpeg({ quality: 80 }).toBuffer();
  }

  return { buffer: result, mime: "image/jpeg" };
}

async function resolveImage(input: string): Promise<string> {
  // Already a data URI — pass through (possibly after size enforcement)
  if (input.startsWith("data:")) {
    const match = input.match(/^data:(image\/\w+);base64,(.+)$/s);
    if (!match) return input;
    const buf = Buffer.from(match[2], "base64");
    const { buffer, mime: overrideMime } = await enforceImageSizeLimit(buf);
    const mime = overrideMime || match[1];
    return `data:${mime};base64,${buffer.toString("base64")}`;
  }

  let buf: Buffer;
  let ext: string;

  if (isUrl(input)) {
    buf = await loadImage(input);
    ext = extname(new URL(input).pathname);
  } else {
    const absPath = validateReadPath(input);
    buf = readFileSync(absPath);
    ext = extname(absPath);
  }

  const { buffer, mime: overrideMime } = await enforceImageSizeLimit(buf);
  const mime = overrideMime || mimeForExt(ext);
  return `data:${mime};base64,${buffer.toString("base64")}`;
}

export interface CompareInput {
  before: string;
  after: string;
  label_before?: string;
  label_after?: string;
}

export async function handleCompare(
  input: CompareInput,
): Promise<CallToolResult> {
  if (!input.before || !input.after) {
    return {
      content: [
        { type: "text", text: "Error: Both before and after are required." },
      ],
      isError: true,
    };
  }

  const labelBefore = input.label_before ?? "Before";
  const labelAfter = input.label_after ?? "After";

  try {
    const beforeSrc = await resolveImage(input.before);
    const afterSrc = await resolveImage(input.after);

    // Inject data into viewer HTML
    const viewerTemplate = getViewerHtml();
    const safeJson = JSON.stringify({
      before: beforeSrc,
      after: afterSrc,
      labelBefore,
      labelAfter,
    }).replace(/</g, "\\u003c");
    const dataScript = `<script>window.__COMPARE_DATA__=${safeJson};</script>`;
    const html = viewerTemplate.replace("</head>", `${dataScript}\n</head>`);

    return {
      content: [
        {
          type: "text" as const,
          text: `📊 Comparing images:\n• Before: ${input.before} (${labelBefore})\n• After: ${input.after} (${labelAfter})\n\nUse the slider to compare, scroll to zoom, double-click to toggle zoom. Keys: 1/2/3 for before/split/after.`,
        },
        {
          type: "resource" as const,
          resource: {
            uri: "ui://topaz/viewer",
            mimeType: "text/html",
            text: html,
          },
        },
      ],
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      content: [
        { type: "text", text: `Error comparing images: ${message}` },
      ],
      isError: true,
    };
  }
}
