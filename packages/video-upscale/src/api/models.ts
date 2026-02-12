import type { VideoModelInfo } from "./types.js";

/**
 * Known Topaz Video AI models.
 * These mirror the models available in Topaz Video AI desktop app.
 * The exact API model identifiers may differ — marked as assumption in decisions.md.
 */
export const VIDEO_MODELS: VideoModelInfo[] = [
  { name: "Proteus", description: "Best all-around model for general video enhancement and upscaling." },
  { name: "Gaia", description: "High fidelity model optimized for natural/organic footage." },
  { name: "Artemis", description: "Fast model balancing quality and speed. Good for batch processing." },
  { name: "Iris", description: "Optimized for low-light and noisy video. Strong denoising." },
  { name: "Nyx", description: "Specialized for extremely noisy/low-light footage." },
  { name: "Dione", description: "Designed for interlaced video and TV content." },
  { name: "Themis", description: "Motion-aware model for high-motion content (sports, action)." },
];

export function getDefaultModel(): string {
  return "Proteus";
}
