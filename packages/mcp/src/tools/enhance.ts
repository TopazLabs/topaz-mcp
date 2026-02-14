import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import sharp from "sharp";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { loadImage } from "../lib/fetch-url.js";
import { TopazClient, readImageFile } from "../api/client.js";
import type { EnhanceRequest, EnhanceModel } from "../api/types.js";
import { autoSelectModel, ENHANCE_MODELS, FOUR_K_WIDTH } from "../api/models.js";

/** Parse the size parameter into target pixel dimensions. */
export function resolveSize(
  size: { width?: number; height?: number; scale?: number } | undefined,
  origWidth: number,
  origHeight: number,
): { width: number; height: number } {
  if (!size || Object.keys(size).length === 0) {
    // Default: if under 4K, upscale to 4K width proportionally. Otherwise keep at 1x.
    if (origWidth < FOUR_K_WIDTH) {
      const scale = FOUR_K_WIDTH / origWidth;
      return {
        width: FOUR_K_WIDTH,
        height: Math.round(origHeight * scale),
      };
    }
    return { width: origWidth, height: origHeight };
  }

  if (size.scale !== undefined) {
    return {
      width: Math.round(origWidth * size.scale),
      height: Math.round(origHeight * size.scale),
    };
  }

  if (size.width !== undefined && size.height !== undefined) {
    return { width: size.width, height: size.height };
  }

  if (size.width !== undefined) {
    const scale = size.width / origWidth;
    return { width: size.width, height: Math.round(origHeight * scale) };
  }

  if (size.height !== undefined) {
    const scale = size.height / origHeight;
    return { width: Math.round(origWidth * scale), height: size.height };
  }

  return { width: origWidth, height: origHeight };
}

export interface EnhanceInput {
  image: string;
  size?: { width?: number; height?: number; scale?: number };
  model?: string;
}

export async function handleEnhance(
  input: EnhanceInput,
  client: TopazClient,
): Promise<CallToolResult> {
  if (!input.image) {
    return {
      content: [{ type: "text", text: "Error: image is required." }],
      isError: true,
    };
  }

  const isUrl =
    input.image.startsWith("http://") || input.image.startsWith("https://");
  const isDataUri = input.image.startsWith("data:");

  // Load image data to get dimensions
  let imageBuffer: Buffer;
  let imageFilename: string;

  if (isDataUri) {
    // Base64 data URI — decode directly (e.g. from Claude image uploads)
    const match = input.image.match(/^data:image\/(\w+);base64,(.+)$/s);
    if (!match) {
      return {
        content: [{ type: "text", text: "Error: Invalid data URI format. Expected data:image/<type>;base64,<data>" }],
        isError: true,
      };
    }
    const ext = match[1] === "jpeg" ? "jpg" : match[1];
    imageBuffer = Buffer.from(match[2], "base64");
    imageFilename = `image.${ext}`;
  } else if (isUrl) {
    imageBuffer = await loadImage(input.image);
    imageFilename = "image.jpg";
  } else {
    const result = readImageFile(input.image);
    imageBuffer = result.buffer;
    imageFilename = result.filename;
  }

  // Get dimensions using sharp
  const metadata = await sharp(imageBuffer).metadata();
  const origWidth = metadata.width ?? 0;
  const origHeight = metadata.height ?? 0;

  if (origWidth === 0 || origHeight === 0) {
    return {
      content: [
        { type: "text", text: "Error: Could not determine image dimensions." },
      ],
      isError: true,
    };
  }

  // Resolve target size
  const targetSize = resolveSize(input.size, origWidth, origHeight);

  // Select model
  let selectedModel: EnhanceModel;
  let faceEnhancement = false;

  if (input.model) {
    if (!(input.model in ENHANCE_MODELS)) {
      const available = Object.keys(ENHANCE_MODELS).join(", ");
      return {
        content: [
          {
            type: "text",
            text: `Error: Unknown model "${input.model}". Available: ${available}`,
          },
        ],
        isError: true,
      };
    }
    selectedModel = input.model as EnhanceModel;
  } else {
    const auto = autoSelectModel(origWidth);
    selectedModel = auto.model;
    faceEnhancement = auto.faceEnhancement;
  }

  // Build API request
  const req: EnhanceRequest = {
    model: selectedModel,
    output_width: targetSize.width,
    output_height: targetSize.height,
    output_format: "png",
    face_enhancement: faceEnhancement || undefined,
    image: imageBuffer,
    image_filename: imageFilename,
  };

  const startTime = Date.now();

  try {
    const { process_id } = await client.enhance(req);
    const status = await client.pollUntilComplete(process_id);

    // Download result
    const outputDir = path.join(os.tmpdir(), "topaz-mcp");
    const outputPath = await client.downloadToFile(process_id, outputDir);
    const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);

    const modelInfo = ENHANCE_MODELS[selectedModel];

    const summary = [
      `✅ Enhancement complete`,
      ``,
      `**Model:** ${selectedModel} (${modelInfo.type})`,
      `**Input:** ${origWidth}×${origHeight}`,
      `**Output:** ${status.output_width ?? targetSize.width}×${status.output_height ?? targetSize.height}`,
      `**Time:** ${elapsedSec}s`,
      `**File:** ${outputPath}`,
    ].join("\n");

    const content: CallToolResult["content"] = [
      { type: "text", text: summary },
    ];

    // Include enhanced image inline if small enough (<5MB)
    try {
      const outputBuffer = fs.readFileSync(outputPath);
      if (outputBuffer.length < 5 * 1024 * 1024) {
        content.push({
          type: "image",
          data: outputBuffer.toString("base64"),
          mimeType: "image/png",
        });
      }
    } catch {
      // Image too large or read failed — skip inline
    }

    // Include viewer resource reference
    const downloadInfo = await client.getDownloadUrl(process_id);
    content.push({
      type: "resource" as const,
      resource: {
        uri: "ui://topaz/viewer",
        mimeType: "text/html",
        text: buildViewerHtml(
          downloadInfo.input_download_url ?? "",
          downloadInfo.download_url,
        ),
      },
    });

    return { content };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      content: [{ type: "text", text: `Error enhancing image: ${message}` }],
      isError: true,
    };
  }
}

/**
 * Build a minimal viewer HTML that loads the before/after images from URLs.
 * For the full viewer resource, the compare tool is more appropriate.
 */
function buildViewerHtml(beforeUrl: string, afterUrl: string): string {
  const data = JSON.stringify({
    before: beforeUrl,
    after: afterUrl,
    labelBefore: "Original",
    labelAfter: "Enhanced",
  }).replace(/</g, "\\u003c");

  return `<!DOCTYPE html><html><head><script>window.__COMPARE_DATA__=${data};</script></head><body><p>Before/after viewer — use the compare tool for the full interactive experience.</p></body></html>`;
}
