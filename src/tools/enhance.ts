import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { z } from 'zod';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { TopazClient, readImageFile } from '../api/client.js';
import type { EnhanceRequest, EnhanceModel } from '../api/types.js';
import { autoSelectEnhanceModel, ENHANCE_MODELS } from '../api/models.js';

export const ENHANCE_INPUT_SCHEMA = {
  image_path: z.string().optional().describe('Local file path to the image'),
  image_url: z.string().optional().describe('URL to the image'),
  model: z.string().optional().describe('Model name (auto-selects if omitted). Options: Standard V2, Low Resolution V2, CGI, High Fidelity V2, Text Refine, Redefine, Recovery V2, Standard MAX, Wonder, Bloom'),
  output_width: z.number().optional().describe('Output width in pixels (1-32000)'),
  output_height: z.number().optional().describe('Output height in pixels (1-32000)'),
  output_format: z.string().optional().describe('Output format (default: png)'),
  crop_to_fill: z.boolean().optional().describe('Crop to fill output dimensions'),
  face_enhancement: z.boolean().optional().describe('Enable face enhancement'),
  face_enhancement_strength: z.number().optional().describe('Face enhancement strength (0-1)'),
  face_enhancement_creativity: z.number().optional().describe('Face enhancement creativity (0-1)'),
  subject_detection: z.string().optional().describe('Subject detection: All, Foreground, or Background'),
  sharpen: z.number().optional().describe('Sharpen amount (0-1)'),
  denoise: z.number().optional().describe('Denoise amount (0-1)'),
  fix_compression: z.number().optional().describe('Fix compression artifacts (0-1)'),
  prompt: z.string().optional().describe('Prompt for generative models'),
  autoprompt: z.boolean().optional().describe('Auto-generate prompt for generative models'),
  creativity: z.number().optional().describe('Creativity level for generative models (1-6)'),
  texture: z.number().optional().describe('Texture level for generative models (1-5)'),
  has_text: z.boolean().optional().describe('Hint: image contains text/logos'),
  is_digital_art: z.boolean().optional().describe('Hint: image is digital art/CGI'),
  is_low_resolution: z.boolean().optional().describe('Hint: image is very low resolution'),
  is_creative: z.boolean().optional().describe('Hint: user wants creative enhancement'),
};

export interface EnhanceToolInput {
  image_path?: string;
  image_url?: string;
  model?: string;
  output_width?: number;
  output_height?: number;
  output_format?: string;
  crop_to_fill?: boolean;
  face_enhancement?: boolean;
  face_enhancement_strength?: number;
  face_enhancement_creativity?: number;
  subject_detection?: string;
  sharpen?: number;
  denoise?: number;
  fix_compression?: number;
  prompt?: string;
  autoprompt?: boolean;
  creativity?: number;
  texture?: number;
  has_text?: boolean;
  is_digital_art?: boolean;
  is_low_resolution?: boolean;
  is_creative?: boolean;
}

export async function handleEnhance(input: EnhanceToolInput, client: TopazClient): Promise<CallToolResult> {
  if (!input.image_path && !input.image_url) {
    return { content: [{ type: 'text', text: 'Error: Either image_path or image_url is required.' }], isError: true };
  }

  const selectedModel: EnhanceModel = (input.model as EnhanceModel) ?? autoSelectEnhanceModel({
    hasText: input.has_text,
    isDigitalArt: input.is_digital_art,
    isLowResolution: input.is_low_resolution,
    isCreative: input.is_creative,
  });

  if (!(selectedModel in ENHANCE_MODELS)) {
    return { content: [{ type: 'text', text: `Error: Unknown model "${selectedModel}". Use the models tool to list available models.` }], isError: true };
  }

  const req: EnhanceRequest = {
    model: selectedModel,
    output_format: (input.output_format as 'jpeg' | 'png' | 'tiff') ?? 'png',
  };

  if (input.image_path) {
    const { buffer, filename } = readImageFile(input.image_path);
    req.image = buffer;
    req.image_filename = filename;
  } else if (input.image_url) {
    req.source_url = input.image_url;
  }

  if (input.output_width !== undefined) req.output_width = input.output_width;
  if (input.output_height !== undefined) req.output_height = input.output_height;
  if (input.crop_to_fill !== undefined) req.crop_to_fill = input.crop_to_fill;
  if (input.face_enhancement !== undefined) req.face_enhancement = input.face_enhancement;
  if (input.face_enhancement_strength !== undefined) req.face_enhancement_strength = input.face_enhancement_strength;
  if (input.face_enhancement_creativity !== undefined) req.face_enhancement_creativity = input.face_enhancement_creativity;
  if (input.subject_detection !== undefined) req.subject_detection = input.subject_detection as 'All' | 'Foreground' | 'Background';
  if (input.sharpen !== undefined) req.sharpen = input.sharpen;
  if (input.denoise !== undefined) req.denoise = input.denoise;
  if (input.fix_compression !== undefined) req.fix_compression = input.fix_compression;
  if (input.prompt !== undefined) req.prompt = input.prompt;
  if (input.autoprompt !== undefined) req.autoprompt = input.autoprompt;
  if (input.creativity !== undefined) req.creativity = input.creativity;
  if (input.texture !== undefined) req.texture = input.texture;

  const startTime = Date.now();

  try {
    const { process_id } = await client.enhance(req);
    const status = await client.pollUntilComplete(process_id);

    // Get download URLs for both original and enhanced
    const downloadInfo = await client.getDownloadUrl(process_id);

    // Download result to local file
    const outputDir = path.join(os.tmpdir(), 'topaz-mcp');
    const outputPath = await client.downloadToFile(process_id, outputDir);

    const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
    const modelInfo = ENHANCE_MODELS[selectedModel];

    // Structured data for the viewer app
    const viewerData = {
      beforeUrl: downloadInfo.input_download_url ?? '',
      afterUrl: downloadInfo.download_url,
      model: selectedModel,
      modelType: modelInfo.type,
      inputWidth: status.input_width ?? 0,
      inputHeight: status.input_height ?? 0,
      inputFormat: status.input_format ?? '',
      outputWidth: status.output_width ?? 0,
      outputHeight: status.output_height ?? 0,
      outputFormat: status.output_format ?? req.output_format ?? 'png',
      processingSec: elapsedSec,
      processId: process_id,
    };

    const summary = [
      `✅ Enhancement complete`,
      ``,
      `**Model:** ${selectedModel} (${modelInfo.type})`,
      `**Input:** ${status.input_width ?? '?'}×${status.input_height ?? '?'} ${status.input_format ?? ''}`,
      `**Output:** ${status.output_width ?? '?'}×${status.output_height ?? '?'} ${status.output_format ?? req.output_format}`,
      `**Time:** ${elapsedSec}s`,
      `**Process ID:** ${process_id}`,
      `**Output file:** ${outputPath}`,
      ``,
      `<!-- VIEWER_DATA:${JSON.stringify(viewerData)} -->`,
    ].join('\n');

    const content: CallToolResult['content'] = [{ type: 'text', text: summary }];

    // Include enhanced image in result if small enough
    try {
      const outputBuffer = fs.readFileSync(outputPath);
      if (outputBuffer.length < 5 * 1024 * 1024) {
        const mimeType = req.output_format === 'jpeg' ? 'image/jpeg' : req.output_format === 'tiff' ? 'image/tiff' : 'image/png';
        content.push({ type: 'image', data: outputBuffer.toString('base64'), mimeType });
      }
    } catch {
      // Image too large or read failed
    }

    return { content };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { content: [{ type: 'text', text: `Error enhancing image: ${message}` }], isError: true };
  }
}
