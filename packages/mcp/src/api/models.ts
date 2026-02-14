import type { EnhanceModel, EnhanceGenerativeModel } from "./types.js";

export interface ModelInfo {
  description: string;
  type: "standard" | "generative";
  bestFor: string;
}

export const ENHANCE_MODELS: Record<EnhanceModel, ModelInfo> = {
  "Standard V2": {
    description: "Balanced enhancement for most photos",
    type: "standard",
    bestFor: "General photos",
  },
  "Low Resolution V2": {
    description: "Best for very small or low-quality images",
    type: "standard",
    bestFor: "Tiny images, thumbnails",
  },
  CGI: {
    description: "Optimized for digital art, renders, and illustrations",
    type: "standard",
    bestFor: "Digital art, CGI, illustrations",
  },
  "High Fidelity V2": {
    description: "Maximum detail preservation for high-quality sources",
    type: "standard",
    bestFor: "Already-good photos needing upscale",
  },
  "Text Refine": {
    description: "Preserves and sharpens text in images",
    type: "standard",
    bestFor: "Screenshots, documents, text-heavy images",
  },
  Redefine: {
    description: "AI-powered creative enhancement",
    type: "generative",
    bestFor: "Creative reinterpretation",
  },
  "Recovery V2": {
    description: "Restores old, damaged, or heavily degraded photos",
    type: "generative",
    bestFor: "Old photos, damaged images",
  },
  "Standard MAX": {
    description: "Maximum quality generative enhancement",
    type: "generative",
    bestFor: "Best possible quality, slow",
  },
  Wonder: {
    description: "Best for low-res images with text, logos, or fine detail",
    type: "generative",
    bestFor: "Low-res images, text, logos",
  },
  Bloom: {
    description: "Creative/artistic generative enhancement",
    type: "generative",
    bestFor: "Stylistic detail, creative enhancement",
  },
};

const GENERATIVE_ENHANCE_MODELS = new Set<string>([
  "Redefine",
  "Recovery V2",
  "Standard MAX",
  "Wonder",
  "Bloom",
]);

export function isGenerativeEnhanceModel(
  model: string,
): model is EnhanceGenerativeModel {
  return GENERATIVE_ENHANCE_MODELS.has(model);
}

/** 2K width threshold for default upscaling */
export const DEFAULT_TARGET_WIDTH = 2048;

/**
 * Auto-select model based on image dimensions.
 * Under 2K → Wonder (best for low-res), 2K+ → Standard V2.
 */
export function autoSelectModel(imageWidth: number): {
  model: EnhanceModel;
  faceEnhancement: boolean;
} {
  if (imageWidth < DEFAULT_TARGET_WIDTH) {
    return { model: "Wonder", faceEnhancement: false };
  }
  return { model: "Standard V2", faceEnhancement: true };
}
