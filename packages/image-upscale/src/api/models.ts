import type { ModelInfo } from "./types.js";

export const MODELS: ModelInfo[] = [
  // Standard (fast)
  { name: "Standard V2", category: "standard", description: "General-purpose upscaling. Best all-around model for photos." },
  { name: "Low Resolution V2", category: "standard", description: "Optimized for very low-resolution inputs (under 500px)." },
  { name: "CGI", category: "standard", description: "Best for digital art, CGI renders, and illustrations." },
  { name: "High Fidelity V2", category: "standard", description: "Maximum detail preservation. Best when input is already high quality." },
  { name: "Text Refine", category: "standard", description: "Optimized for images containing text, logos, and sharp edges." },

  // Generative (slower, async)
  { name: "Redefine", category: "generative", description: "AI-powered detail generation for heavily degraded images.", supports_creativity: true, supports_prompt: true },
  { name: "Recovery V2", category: "generative", description: "Recovers detail from extremely low-quality or compressed images.", supports_creativity: true },
  { name: "Standard MAX", category: "generative", description: "Enhanced version of Standard V2 with generative detail.", supports_creativity: true },
  { name: "Wonder", category: "generative", description: "Best for low-res images with text, logos, or fine detail. AI-generated enhancement.", supports_creativity: true, supports_prompt: true },
  { name: "Bloom", category: "generative", description: "Creative/artistic enhancement. Adds stylistic detail.", supports_creativity: true, supports_prompt: true },

  // Sharpen
  { name: "Standard", category: "sharpen", description: "General-purpose sharpening for slightly soft images." },
  { name: "Strong", category: "sharpen", description: "Aggressive sharpening for very blurry images." },
  { name: "Lens Blur", category: "sharpen", description: "Corrects optical blur from lens defocus." },
  { name: "Lens Blur V2", category: "sharpen", description: "Improved lens blur correction with better detail preservation." },
  { name: "Motion Blur", category: "sharpen", description: "Corrects motion blur from camera shake or subject movement." },
  { name: "Natural", category: "sharpen", description: "Subtle, natural sharpening for portraits and natural scenes." },
  { name: "Refocus", category: "sharpen", description: "Refocuses slightly soft or out-of-focus images." },
  { name: "Wildlife", category: "sharpen", description: "Optimized sharpening for wildlife and nature photography." },
  { name: "Portrait", category: "sharpen", description: "Face-aware sharpening optimized for portraits." },
  { name: "Super Focus V2", category: "sharpen", description: "AI generative focus correction for severely out-of-focus images.", supports_creativity: true },

  // Denoise
  { name: "Normal", category: "denoise", description: "Light noise reduction preserving maximum detail." },
  { name: "Strong", category: "denoise", description: "Aggressive noise reduction for high-ISO images." },
  { name: "Extreme", category: "denoise", description: "Maximum noise reduction for severely noisy images." },
  { name: "Nyx High Fidelity", category: "denoise", description: "AI-powered denoising optimized for night/low-light photography." },
];

export function getUpscaleModels(): ModelInfo[] {
  return MODELS.filter((m) => m.category === "standard" || m.category === "generative");
}

export function getSharpenModels(): ModelInfo[] {
  return MODELS.filter((m) => m.category === "sharpen");
}

export function getDenoiseModels(): ModelInfo[] {
  return MODELS.filter((m) => m.category === "denoise");
}

/**
 * Auto-select the best upscale model based on hints.
 * Returns model name string.
 */
export function autoSelectModel(hints?: {
  hasText?: boolean;
  isCGI?: boolean;
  isCreative?: boolean;
  isLowRes?: boolean;
}): string {
  if (!hints) return "Standard V2";
  if (hints.isCreative) return "Bloom";
  if (hints.hasText) return "Wonder";
  if (hints.isCGI) return "CGI";
  if (hints.isLowRes) return "Wonder";
  return "Standard V2";
}
