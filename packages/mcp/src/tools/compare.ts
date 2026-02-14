import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { validateReadPath } from "../lib/path-security.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function getViewerHtml(): string {
  const { readFileSync } = require("node:fs") as typeof import("node:fs");
  const appPath = join(__dirname, "..", "apps", "viewer.html");
  if (!existsSync(appPath)) {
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

/** Resolve an image input to a URL the viewer can load. */
function resolveImageSrc(input: string): string {
  if (isUrl(input)) {
    return input;
  }
  // Local file — validate and convert to file:// URL
  const absPath = validateReadPath(input);
  return `file://${absPath}`;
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
    const beforeSrc = resolveImageSrc(input.before);
    const afterSrc = resolveImageSrc(input.after);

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
          text: `Comparing images:\n• Before: ${input.before} (${labelBefore})\n• After: ${input.after} (${labelAfter})\n\nUse the slider to compare, scroll to zoom, double-click to toggle zoom. Keys: 1/2/3 for before/split/after.`,
        },
        {
          type: "resource" as const,
          resource: {
            uri: "ui://topaz/viewer",
            mimeType: "text/html+mcp",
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
