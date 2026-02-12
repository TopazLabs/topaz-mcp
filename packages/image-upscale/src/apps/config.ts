// Enhancement Configurator - Config Injection Module
// Reads configuration from window.__ENHANCE_CONFIG__ for pre-populating the UI

export interface EnhanceConfig {
  model?: string;
  output_width?: number;
  output_height?: number;
  output_format?: 'png' | 'jpeg' | 'tiff' | 'webp';
  sharpen?: number;
  denoise?: number;
  fix_compression?: number;
  face_enhancement?: boolean;
  face_enhancement_strength?: number;
  creativity?: number;
  texture?: number;
  prompt?: string;
  autoprompt?: boolean;
}

declare global {
  interface Window {
    __ENHANCE_CONFIG__?: EnhanceConfig;
  }
}

export function getEnhanceConfig(): EnhanceConfig {
  return window.__ENHANCE_CONFIG__ ?? {};
}
