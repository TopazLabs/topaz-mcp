import { submitUpscale, pollUntilComplete, downloadResult } from "../api/client.js";
import { autoSelectModel } from "../api/models.js";
import type { UpscaleRequest } from "../api/types.js";
import * as path from "node:path";
import * as os from "node:os";

export interface UpscaleInput {
  image?: string;
  url?: string;
  model?: string;
  output_width?: number;
  output_height?: number;
  output_format?: "jpeg" | "png" | "tiff";
  face_enhancement?: boolean;
  sharpen?: number;
  denoise?: number;
  creativity?: number;
  prompt?: string;
}

export async function handleUpscale(input: UpscaleInput): Promise<string> {
  const model = input.model ?? autoSelectModel();

  const req: UpscaleRequest = {
    model,
    output_width: input.output_width,
    output_height: input.output_height,
    output_format: input.output_format ?? "png",
    face_enhancement: input.face_enhancement,
    sharpen: input.sharpen,
    denoise: input.denoise,
    creativity: input.creativity,
    prompt: input.prompt,
  };

  const { process_id } = await submitUpscale(input.image, input.url, req);
  const status = await pollUntilComplete(process_id);

  if (status.status === "Failed") {
    return `❌ Enhancement failed: ${status.error ?? "Unknown error"}\nProcess ID: ${process_id}`;
  }

  if (status.status === "Cancelled") {
    return `❌ Enhancement was cancelled.\nProcess ID: ${process_id}`;
  }

  const ext = input.output_format ?? "png";
  const outputPath = path.join(os.tmpdir(), `topaz-${process_id}.${ext}`);
  await downloadResult(process_id, outputPath);

  return [
    `✅ Image enhanced successfully!`,
    `Model: ${model}`,
    `Output: ${outputPath}`,
    `Process ID: ${process_id}`,
  ].join("\n");
}
