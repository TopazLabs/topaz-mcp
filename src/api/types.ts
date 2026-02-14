export type ImageFormat = 'jpeg' | 'png' | 'tiff';
export type SubjectDetection = 'All' | 'Foreground' | 'Background';
export type JobStatus = 'Pending' | 'Processing' | 'Completed' | 'Failed' | 'Cancelled';

export type EnhanceStandardModel =
  | 'Standard V2'
  | 'Low Resolution V2'
  | 'CGI'
  | 'High Fidelity V2'
  | 'Text Refine';

export type EnhanceGenerativeModel =
  | 'Redefine'
  | 'Recovery V2'
  | 'Standard MAX'
  | 'Wonder'
  | 'Bloom';

export type EnhanceModel = EnhanceStandardModel | EnhanceGenerativeModel;

export type SharpenStandardModel =
  | 'Standard'
  | 'Strong'
  | 'Lens Blur'
  | 'Lens Blur V2'
  | 'Motion Blur'
  | 'Natural'
  | 'Refocus'
  | 'Wildlife'
  | 'Portrait';

export type SharpenGenerativeModel = 'Super Focus V2';
export type SharpenModel = SharpenStandardModel | SharpenGenerativeModel;

export type DenoiseModel = 'Normal' | 'Strong' | 'Extreme' | 'Nyx High Fidelity';

export interface EnhanceRequest {
  image?: Buffer;
  image_filename?: string;
  source_url?: string;
  source_id?: string;
  model?: EnhanceModel;
  output_width?: number;
  output_height?: number;
  output_format?: ImageFormat;
  crop_to_fill?: boolean;
  face_enhancement?: boolean;
  face_enhancement_strength?: number;
  face_enhancement_creativity?: number;
  subject_detection?: SubjectDetection;
  sharpen?: number;
  denoise?: number;
  fix_compression?: number;
  strength?: number;
  prompt?: string;
  autoprompt?: boolean;
  creativity?: number;
  texture?: number;
  detail?: number;
}

export interface DenoiseRequest {
  image?: Buffer;
  image_filename?: string;
  source_url?: string;
  source_id?: string;
  model?: DenoiseModel;
  output_format?: ImageFormat;
  face_enhancement?: boolean;
  face_enhancement_strength?: number;
  face_enhancement_creativity?: number;
  subject_detection?: SubjectDetection;
  strength?: number;
  minor_deblur?: number;
  original_detail?: number;
}

export interface SharpenRequest {
  image?: Buffer;
  image_filename?: string;
  source_url?: string;
  source_id?: string;
  model?: SharpenModel;
  output_format?: ImageFormat;
  face_enhancement?: boolean;
  face_enhancement_strength?: number;
  face_enhancement_creativity?: number;
  subject_detection?: SubjectDetection;
  strength?: number;
  minor_denoise?: number;
  denoise_strength?: number;
  sharpen_strength?: number;
  detail?: number;
  focus_boost?: number;
}

export interface SubmitResponse {
  process_id: string;
  eta: number;
}

export interface StatusResponse {
  process_id: string;
  source_id?: string;
  filename?: string;
  input_format?: string;
  input_height?: number;
  input_width?: number;
  output_format?: string;
  output_height?: number;
  output_width?: number;
  category?: string;
  model_type?: string;
  model?: string;
  subject_detection?: string;
  face_enhancement?: boolean;
  face_enhancement_creativity?: number;
  face_enhancement_strength?: number;
  crop_to_fill?: boolean;
  options_json?: string;
  status: JobStatus;
  progress: number;
  eta: number;
  creation_time: number;
  modification_time: number;
  credits?: number;
}

export interface DownloadResponse {
  download_url: string;
  input_download_url?: string;
  expiration: number;
}
