/** Topaz API request/response types */

export interface UpscaleRequest {
  model?: string;
  output_width?: number;
  output_height?: number;
  output_format?: "jpeg" | "png" | "tiff";
  face_enhancement?: boolean;
  sharpen?: number;
  denoise?: number;
  creativity?: number;
  prompt?: string;
  source_url?: string;
}

export interface DenoiseRequest {
  model: string;
  output_format?: "jpeg" | "png" | "tiff";
  source_url?: string;
}

export interface SharpenRequest {
  model: string;
  output_format?: "jpeg" | "png" | "tiff";
  source_url?: string;
}

export interface ProcessResponse {
  process_id: string;
  status: string;
}

export interface StatusResponse {
  process_id: string;
  status: "Pending" | "Processing" | "Completed" | "Failed" | "Cancelled";
  progress?: number;
  eta_seconds?: number;
  error?: string;
  download_url?: string;
}

export interface ModelInfo {
  name: string;
  category: "standard" | "generative" | "sharpen" | "denoise";
  description: string;
  supports_creativity?: boolean;
  supports_prompt?: boolean;
}
