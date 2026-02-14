export type ImageFormat = "jpeg" | "png" | "tiff";
export type JobStatus = "Pending" | "Processing" | "Completed" | "Failed" | "Cancelled";

export type EnhanceStandardModel =
  | "Standard V2"
  | "Low Resolution V2"
  | "CGI"
  | "High Fidelity V2"
  | "Text Refine";

export type EnhanceGenerativeModel =
  | "Redefine"
  | "Recovery V2"
  | "Standard MAX"
  | "Wonder"
  | "Wonder 2"
  | "Bloom";

export type EnhanceModel = EnhanceStandardModel | EnhanceGenerativeModel;

export interface EnhanceRequest {
  image?: Buffer;
  image_filename?: string;
  source_url?: string;
  model?: EnhanceModel;
  output_width?: number;
  output_height?: number;
  output_format?: ImageFormat;
  face_enhancement?: boolean;
}

export interface SubmitResponse {
  process_id: string;
  eta: number;
}

export interface StatusResponse {
  process_id: string;
  input_format?: string;
  input_height?: number;
  input_width?: number;
  output_format?: string;
  output_height?: number;
  output_width?: number;
  model?: string;
  status: JobStatus;
  progress: number;
  eta: number;
  creation_time: number;
  modification_time: number;
}

export interface DownloadResponse {
  download_url: string;
  input_download_url?: string;
  expiration: number;
}
