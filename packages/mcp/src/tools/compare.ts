import { readFileSync, existsSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { validateReadPath, loadImage } from "@topazlabs/shared";

const __dirname = dirname(fileURLToPath(import.meta.url));

function getViewerHtml(): string {
  const appPath = join(__dirname, "..", "apps", "viewer.html");
  if (!existsSync(appPath)) {
    // Fallback to dist/apps path
    const distPath = join(__dirname, "apps", "viewer.html");
    if (!existsSync(distPath)) {
      throw new Error(
        `Viewer HTML not found at ${appPath} or ${distPath}. Run 'npm run build:app' first.`,
      );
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

async function resolveImage(input: string): Promise<string> {
  if (isUrl(input)) {
    // For URLs, fetch and convert to base64 data URI
    const buffer = await loadImage(input);
    // Guess mime from URL extension, fallback to png
    const ext = extname(new URL(input).pathname);
    const mime = mimeForExt(ext);
    return `data:${mime};base64,${buffer.toString("base64")}`;
  }
  // Local file
  const absPath = validateReadPath(input);
  const buf = readFileSync(absPath);
  const ext = extname(absPath);
  const mime = mimeForExt(ext);
  return `data:${mime};base64,${buf.toString("base64")}`;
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
            uri: "app://topaz/viewer",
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
