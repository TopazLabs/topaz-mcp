/** Topaz Video API request/response types */

export interface VideoEnhanceRequest {
  model?: string;
  output_width?: number;
  output_height?: number;
  output_format?: "mp4" | "mov" | "mkv";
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

export interface VideoModelInfo {
  name: string;
  description: string;
}
