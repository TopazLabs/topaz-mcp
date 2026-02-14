import type { EnhanceModel, EnhanceGenerativeModel, SharpenModel, SharpenGenerativeModel, DenoiseModel } from './types.js';

export interface ModelInfo {
  description: string;
  type: 'standard' | 'generative';
  bestFor: string;
}

export const ENHANCE_MODELS: Record<EnhanceModel, ModelInfo> = {
  'Standard V2': { description: 'Balanced enhancement for most photos', type: 'standard', bestFor: 'General photos' },
  'Low Resolution V2': { description: 'Best for very small or low-quality images', type: 'standard', bestFor: 'Tiny images, thumbnails' },
  'CGI': { description: 'Optimized for digital art, renders, and illustrations', type: 'standard', bestFor: 'Digital art, CGI, illustrations' },
  'High Fidelity V2': { description: 'Maximum detail preservation for high-quality sources', type: 'standard', bestFor: 'Already-good photos needing upscale' },
  'Text Refine': { description: 'Preserves and sharpens text in images', type: 'standard', bestFor: 'Screenshots, documents, text-heavy images' },
  'Redefine': { description: 'AI-powered creative enhancement', type: 'generative', bestFor: 'Creative reinterpretation' },
  'Recovery V2': { description: 'Restores old, damaged, or heavily degraded photos', type: 'generative', bestFor: 'Old photos, damaged images' },
  'Standard MAX': { description: 'Maximum quality generative enhancement', type: 'generative', bestFor: 'Best possible quality, slow' },
  'Wonder': { description: 'Artistic AI enhancement with creative freedom', type: 'generative', bestFor: 'Artistic effects' },
  'Bloom': { description: 'Creative/artistic generative enhancement', type: 'generative', bestFor: 'Stylistic detail, creative enhancement' },
};

export const SHARPEN_MODELS: Record<SharpenModel, ModelInfo> = {
  'Standard': { description: 'General sharpening', type: 'standard', bestFor: 'Most photos' },
  'Strong': { description: 'Aggressive sharpening', type: 'standard', bestFor: 'Very soft images' },
  'Lens Blur': { description: 'Corrects lens blur', type: 'standard', bestFor: 'Out-of-focus shots' },
  'Lens Blur V2': { description: 'Improved lens blur correction', type: 'standard', bestFor: 'Out-of-focus shots' },
  'Motion Blur': { description: 'Corrects motion blur', type: 'standard', bestFor: 'Camera shake, moving subjects' },
  'Natural': { description: 'Subtle, natural sharpening', type: 'standard', bestFor: 'Portraits, natural scenes' },
  'Refocus': { description: 'Refocuses slightly soft images', type: 'standard', bestFor: 'Slightly out-of-focus' },
  'Wildlife': { description: 'Optimized for wildlife and nature', type: 'standard', bestFor: 'Animals, nature' },
  'Portrait': { description: 'Face-aware sharpening', type: 'standard', bestFor: 'Portraits' },
  'Super Focus V2': { description: 'AI generative focus correction', type: 'generative', bestFor: 'Severely out-of-focus' },
};

export const DENOISE_MODELS: Record<DenoiseModel, ModelInfo> = {
  'Normal': { description: 'Balanced noise reduction', type: 'standard', bestFor: 'Moderate noise' },
  'Strong': { description: 'Aggressive noise reduction', type: 'standard', bestFor: 'High ISO, heavy noise' },
  'Extreme': { description: 'Maximum noise reduction', type: 'standard', bestFor: 'Extreme noise, very dark photos' },
  'Nyx High Fidelity': { description: 'AI-powered denoising optimized for night/low-light photography', type: 'standard', bestFor: 'Night photography, low-light scenes' },
};

const GENERATIVE_ENHANCE_MODELS: Set<string> = new Set<string>(['Redefine', 'Recovery V2', 'Standard MAX', 'Wonder', 'Bloom']);
const GENERATIVE_SHARPEN_MODELS: Set<string> = new Set<string>(['Super Focus V2']);

export function isGenerativeEnhanceModel(model: string): model is EnhanceGenerativeModel {
  return GENERATIVE_ENHANCE_MODELS.has(model);
}

export function isGenerativeSharpenModel(model: string): model is SharpenGenerativeModel {
  return GENERATIVE_SHARPEN_MODELS.has(model);
}

export function autoSelectEnhanceModel(hints: {
  hasText?: boolean;
  isDigitalArt?: boolean;
  isLowResolution?: boolean;
  isCreative?: boolean;
}): EnhanceModel {
  if (hints.hasText) return 'Text Refine';
  if (hints.isDigitalArt) return 'CGI';
  if (hints.isLowResolution) return 'Low Resolution V2';
  if (hints.isCreative) return 'Recovery V2';
  return 'Standard V2';
}
