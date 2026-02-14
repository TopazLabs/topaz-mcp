import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { readFileSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { validateReadPath, toolError } from "@topazlabs/shared";

const __dirname = dirname(fileURLToPath(import.meta.url));

function getViewerHtml(): string {
  const appPath = join(__dirname, "apps", "viewer.html");
  if (!existsSync(appPath)) {
    throw new Error(
      `Viewer HTML not found at ${appPath}. Run 'npm run build:app' first.`,
    );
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
    ".svg": "image/svg+xml",
  };
  return map[ext.toLowerCase()] ?? "image/png";
}

function resolveImage(input: string): string {
  if (isUrl(input)) return input;
  const absPath = validateReadPath(input);
  const buf = readFileSync(absPath);
  const ext = absPath.substring(absPath.lastIndexOf("."));
  const mime = mimeForExt(ext);
  return `data:${mime};base64,${buf.toString("base64")}`;
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "@topazlabs/compare-image",
    version: "0.1.0",
  });

  server.tool(
    "compare",
    "Compare two images side-by-side with an interactive before/after slider viewer. Supports zoom, pan, and toggle views.",
    {
      before: z
        .string()
        .describe('Path or URL to the "before" image'),
      after: z
        .string()
        .describe('Path or URL to the "after" image'),
      label_before: z
        .string()
        .optional()
        .default("Before")
        .describe("Label for the before image"),
      label_after: z
        .string()
        .optional()
        .default("After")
        .describe("Label for the after image"),
    },
    async ({ before, after, label_before, label_after }) => {
      try {
        const beforeSrc = resolveImage(before);
        const afterSrc = resolveImage(after);

        // Inject data into viewer HTML
        const viewerTemplate = getViewerHtml();
        // Escape `<` as `\u003c` to prevent XSS via `</script>` injection
        const safeJson = JSON.stringify({
          before: beforeSrc,
          after: afterSrc,
          labelBefore: label_before,
          labelAfter: label_after,
        }).replace(/</g, "\\u003c");
        const dataScript = `<script>window.__COMPARE_DATA__=${safeJson};</script>`;

        const html = viewerTemplate.replace(
          "</head>",
          `${dataScript}\n</head>`,
        );

        return {
          content: [
            {
              type: "text" as const,
              text: `📊 Comparing images:\n• Before: ${before} (${label_before})\n• After: ${after} (${label_after})\n\nUse the slider to compare, scroll to zoom, double-click to toggle zoom. Keys: 1/2/3 for before/split/after.`,
            },
            {
              type: "resource" as const,
              resource: {
                uri: "app://topaz-compare-image/viewer",
                mimeType: "text/html",
                text: html,
              },
            },
          ],
        };
      } catch (err) {
        return toolError(
          err instanceof Error ? err.message : String(err),
        );
      }
    },
  );

  return server;
}
