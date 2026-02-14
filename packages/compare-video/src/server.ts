import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { execFileSync } from "node:child_process";
import { existsSync, statSync, readFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { validateReadPath, validateUrl, toolError } from "@topazlabs/shared";

interface VideoMeta {
  width: number;
  height: number;
  duration: string;
  codec: string;
  fileSize: string;
}

function hasFfmpeg(): boolean {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function isUrl(s: string): boolean {
  return /^https?:\/\//i.test(s);
}

function getVideoMeta(input: string): VideoMeta {
  const probe = execFileSync(
    "ffprobe",
    [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      input,
    ],
    { encoding: "utf-8", maxBuffer: 10 * 1024 * 1024 },
  );
  const data = JSON.parse(probe);
  const videoStream = data.streams?.find(
    (s: Record<string, unknown>) => s.codec_type === "video",
  );

  const width = videoStream?.width ?? 0;
  const height = videoStream?.height ?? 0;
  const codec = videoStream?.codec_name ?? "unknown";
  const duration = data.format?.duration
    ? `${parseFloat(data.format.duration).toFixed(2)}s`
    : "unknown";

  let fileSize = "unknown";
  if (!isUrl(input) && existsSync(input)) {
    fileSize = formatBytes(statSync(input).size);
  } else if (data.format?.size) {
    fileSize = formatBytes(parseInt(data.format.size, 10));
  }

  return { width, height, duration, codec, fileSize };
}

function extractFrame(
  input: string,
  outputPath: string,
  timeSec = 1,
): void {
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-ss",
      String(timeSec),
      "-i",
      input,
      "-frames:v",
      "1",
      "-q:v",
      "2",
      outputPath,
    ],
    { stdio: "pipe", maxBuffer: 10 * 1024 * 1024 },
  );
}

function createSideBySide(
  leftPath: string,
  rightPath: string,
  outputPath: string,
): void {
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      leftPath,
      "-i",
      rightPath,
      "-filter_complex",
      "[0][1]hstack=inputs=2",
      "-q:v",
      "2",
      outputPath,
    ],
    { stdio: "pipe", maxBuffer: 10 * 1024 * 1024 },
  );
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "@topazlabs/compare-video",
    version: "0.1.0",
  });

  server.tool(
    "compare",
    "Compare two videos by extracting representative frames and showing metadata (resolution, duration, codec, file size). Requires ffmpeg.",
    {
      before: z
        .string()
        .describe('Path or URL to the "before" video'),
      after: z
        .string()
        .describe('Path or URL to the "after" video'),
      label_before: z
        .string()
        .optional()
        .default("Before")
        .describe("Label for the before video"),
      label_after: z
        .string()
        .optional()
        .default("After")
        .describe("Label for the after video"),
    },
    async ({ before, after, label_before, label_after }) => {
      try {
        if (!hasFfmpeg()) {
          return toolError(
            "ffmpeg is not installed or not in PATH. Install ffmpeg to use video comparison.\n\nInstall: https://ffmpeg.org/download.html",
          );
        }

        let beforePath: string;
        let afterPath: string;

        if (isUrl(before)) {
          await validateUrl(before);
          beforePath = before;
        } else {
          beforePath = validateReadPath(before);
        }

        if (isUrl(after)) {
          await validateUrl(after);
          afterPath = after;
        } else {
          afterPath = validateReadPath(after);
        }

        // Validate local files exist
        if (!isUrl(before) && !existsSync(beforePath)) {
          return toolError(`Before video not found: ${beforePath}`);
        }
        if (!isUrl(after) && !existsSync(afterPath)) {
          return toolError(`After video not found: ${afterPath}`);
        }

        // Get metadata
        let beforeMeta: VideoMeta;
        let afterMeta: VideoMeta;
        try {
          beforeMeta = getVideoMeta(beforePath);
        } catch (e) {
          return toolError(
            `Failed to read before video metadata: ${e instanceof Error ? e.message : e}`,
          );
        }
        try {
          afterMeta = getVideoMeta(afterPath);
        } catch (e) {
          return toolError(
            `Failed to read after video metadata: ${e instanceof Error ? e.message : e}`,
          );
        }

        // Extract frames and create side-by-side
        const workDir = join(
          tmpdir(),
          `topaz-compare-video-${randomUUID()}`,
        );
        mkdirSync(workDir, { recursive: true });

        const beforeFrame = join(workDir, "before.jpg");
        const afterFrame = join(workDir, "after.jpg");
        const sideBySide = join(workDir, "comparison.jpg");

        try {
          extractFrame(beforePath, beforeFrame);
          extractFrame(afterPath, afterFrame);
          createSideBySide(beforeFrame, afterFrame, sideBySide);
        } catch (e) {
          // Frame extraction failed — return text-only comparison
          const textResult = [
            `📊 Video Comparison`,
            ``,
            `**${label_before}:** ${before}`,
            `  Resolution: ${beforeMeta.width}×${beforeMeta.height}`,
            `  Duration: ${beforeMeta.duration}`,
            `  Codec: ${beforeMeta.codec}`,
            `  File size: ${beforeMeta.fileSize}`,
            ``,
            `**${label_after}:** ${after}`,
            `  Resolution: ${afterMeta.width}×${afterMeta.height}`,
            `  Duration: ${afterMeta.duration}`,
            `  Codec: ${afterMeta.codec}`,
            `  File size: ${afterMeta.fileSize}`,
            ``,
            `⚠️ Frame extraction failed: ${e}`,
          ].join("\n");

          return {
            content: [{ type: "text" as const, text: textResult }],
          };
        }

        // Build response with image + text
        const textSummary = [
          `📊 Video Comparison`,
          ``,
          `**${label_before}:** ${before}`,
          `  Resolution: ${beforeMeta.width}×${beforeMeta.height}`,
          `  Duration: ${beforeMeta.duration}`,
          `  Codec: ${beforeMeta.codec}`,
          `  File size: ${beforeMeta.fileSize}`,
          ``,
          `**${label_after}:** ${after}`,
          `  Resolution: ${afterMeta.width}×${afterMeta.height}`,
          `  Duration: ${afterMeta.duration}`,
          `  Codec: ${afterMeta.codec}`,
          `  File size: ${afterMeta.fileSize}`,
          ``,
          `Side-by-side frame comparison (at 1s mark): ${sideBySide}`,
        ].join("\n");

        const imageData = readFileSync(sideBySide).toString("base64");

        return {
          content: [
            { type: "text" as const, text: textSummary },
            {
              type: "image" as const,
              data: imageData,
              mimeType: "image/jpeg",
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
