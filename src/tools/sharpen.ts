import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { z } from 'zod';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { TopazClient, readImageFile } from '../api/client.js';
import type { SharpenRequest, SharpenModel } from '../api/types.js';
import { SHARPEN_MODELS } from '../api/models.js';

export interface SharpenToolInput {
  image_path?: string;
  image_url?: string;
  model?: string;
  output_format?: string;
  strength?: number;
  minor_denoise?: number;
  denoise_strength?: number;
  sharpen_strength?: number;
  detail?: number;
  focus_boost?: number;
  face_enhancement?: boolean;
  face_enhancement_strength?: number;
  face_enhancement_creativity?: number;
  subject_detection?: string;
}

export const SHARPEN_INPUT_SCHEMA = {
  image_path: z.string().optional().describe('Local file path to the image'),
  image_url: z.string().optional().describe('URL to the image'),
  model: z.string().optional().describe('Sharpen model (default: Standard). See models tool for options.'),
  output_format: z.string().optional().describe('Output format: jpeg, png, tiff (default: png)'),
  strength: z.number().optional().describe('Sharpen strength (0-1)'),
  minor_denoise: z.number().optional().describe('Minor denoise amount (0-1)'),
  denoise_strength: z.number().optional().describe('Denoise strength (0-1)'),
  sharpen_strength: z.number().optional().describe('Sharpen strength (0-1)'),
  detail: z.number().optional().describe('Detail level (0-1)'),
  focus_boost: z.number().optional().describe('Focus boost (0-1)'),
  face_enhancement: z.boolean().optional().describe('Enable face enhancement'),
  face_enhancement_strength: z.number().optional().describe('Face enhancement strength (0-1)'),
  face_enhancement_creativity: z.number().optional().describe('Face enhancement creativity (0-1)'),
  subject_detection: z.string().optional().describe('Subject detection: All, Foreground, or Background'),
};

export async function handleSharpen(input: SharpenToolInput, client: TopazClient): Promise<CallToolResult> {
  if (!input.image_path && !input.image_url) {
    return { content: [{ type: 'text', text: 'Error: Either image_path or image_url is required.' }], isError: true };
  }

  const selectedModel: SharpenModel = (input.model as SharpenModel) ?? 'Standard';
  if (!(selectedModel in SHARPEN_MODELS)) {
    return { content: [{ type: 'text', text: `Error: Unknown sharpen model "${selectedModel}". Use the models tool to list options.` }], isError: true };
  }

  const req: SharpenRequest = {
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

  if (input.strength !== undefined) req.strength = input.strength;
  if (input.minor_denoise !== undefined) req.minor_denoise = input.minor_denoise;
  if (input.denoise_strength !== undefined) req.denoise_strength = input.denoise_strength;
  if (input.sharpen_strength !== undefined) req.sharpen_strength = input.sharpen_strength;
  if (input.detail !== undefined) req.detail = input.detail;
  if (input.focus_boost !== undefined) req.focus_boost = input.focus_boost;
  if (input.face_enhancement !== undefined) req.face_enhancement = input.face_enhancement;
  if (input.face_enhancement_strength !== undefined) req.face_enhancement_strength = input.face_enhancement_strength;
  if (input.face_enhancement_creativity !== undefined) req.face_enhancement_creativity = input.face_enhancement_creativity;
  if (input.subject_detection !== undefined) req.subject_detection = input.subject_detection as 'All' | 'Foreground' | 'Background';

  const startTime = Date.now();

  try {
    const { process_id } = await client.sharpen(req);
    const status = await client.pollUntilComplete(process_id);
    const outputDir = path.join(os.tmpdir(), 'topaz-mcp');
    const outputPath = await client.downloadToFile(process_id, outputDir);

    const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);

    const summary = [
      `✅ Sharpen complete`,
      ``,
      `**Model:** ${selectedModel}`,
      `**Input:** ${status.input_width ?? '?'}×${status.input_height ?? '?'}`,
      `**Output:** ${status.output_width ?? '?'}×${status.output_height ?? '?'}`,
      `**Time:** ${elapsedSec}s`,
      `**Output file:** ${outputPath}`,
    ].join('\n');

    const content: CallToolResult['content'] = [{ type: 'text', text: summary }];

    try {
      const outputBuffer = fs.readFileSync(outputPath);
      if (outputBuffer.length < 5 * 1024 * 1024) {
        const mimeType = req.output_format === 'jpeg' ? 'image/jpeg' : req.output_format === 'tiff' ? 'image/tiff' : 'image/png';
        content.push({ type: 'image', data: outputBuffer.toString('base64'), mimeType });
      }
    } catch { /* ok */ }

    return { content };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { content: [{ type: 'text', text: `Error sharpening image: ${message}` }], isError: true };
  }
}
