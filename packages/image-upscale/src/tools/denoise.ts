import { submitDenoise, pollUntilComplete, downloadResult } from "../api/client.js";
import * as path from "node:path";
import * as os from "node:os";

export interface DenoiseInput {
  image?: string;
  url?: string;
  model: string;
  output_format?: "jpeg" | "png" | "tiff";
}

export async function handleDenoise(input: DenoiseInput): Promise<string> {
  const { process_id } = await submitDenoise(input.image, input.url, {
    model: input.model,
    output_format: input.output_format ?? "png",
  });

  const status = await pollUntilComplete(process_id);

  if (status.status === "Failed") {
    return `❌ Denoise failed: ${status.error ?? "Unknown error"}\nProcess ID: ${process_id}`;
  }

  if (status.status === "Cancelled") {
    return `❌ Denoise was cancelled.\nProcess ID: ${process_id}`;
  }

  const ext = input.output_format ?? "png";
  const outputPath = path.join(os.tmpdir(), `topaz-denoise-${process_id}.${ext}`);
  await downloadResult(process_id, outputPath);

  return [
    `✅ Image denoised successfully!`,
    `Model: ${input.model}`,
    `Output: ${outputPath}`,
    `Process ID: ${process_id}`,
  ].join("\n");
}
