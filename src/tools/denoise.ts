import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { z } from 'zod';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { TopazClient, readImageFile } from '../api/client.js';
import type { DenoiseRequest, DenoiseModel } from '../api/types.js';
import { DENOISE_MODELS } from '../api/models.js';

export interface DenoiseToolInput {
  image_path?: string;
  image_url?: string;
  model?: string;
  output_format?: string;
  strength?: number;
  minor_deblur?: number;
  original_detail?: number;
  face_enhancement?: boolean;
  face_enhancement_strength?: number;
  face_enhancement_creativity?: number;
  subject_detection?: string;
}

export const DENOISE_INPUT_SCHEMA = {
  image_path: z.string().optional().describe('Local file path to the image'),
  image_url: z.string().optional().describe('URL to the image'),
  model: z.string().optional().describe('Denoise model: Normal, Strong, Extreme, or Nyx High Fidelity (default: Normal)'),
  output_format: z.string().optional().describe('Output format: jpeg, png, tiff (default: png)'),
  strength: z.number().optional().describe('Denoise strength (0-1)'),
  minor_deblur: z.number().optional().describe('Minor deblur amount (0-1)'),
  original_detail: z.number().optional().describe('Original detail preservation (0-1)'),
  face_enhancement: z.boolean().optional().describe('Enable face enhancement'),
  face_enhancement_strength: z.number().optional().describe('Face enhancement strength (0-1)'),
  face_enhancement_creativity: z.number().optional().describe('Face enhancement creativity (0-1)'),
  subject_detection: z.string().optional().describe('Subject detection: All, Foreground, or Background'),
};

export async function handleDenoise(input: DenoiseToolInput, client: TopazClient): Promise<CallToolResult> {
  if (!input.image_path && !input.image_url) {
    return { content: [{ type: 'text', text: 'Error: Either image_path or image_url is required.' }], isError: true };
  }

  const selectedModel: DenoiseModel = (input.model as DenoiseModel) ?? 'Normal';
  if (!(selectedModel in DENOISE_MODELS)) {
    return { content: [{ type: 'text', text: `Error: Unknown denoise model "${selectedModel}". Options: Normal, Strong, Extreme, Nyx High Fidelity` }], isError: true };
  }

  const req: DenoiseRequest = {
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
  if (input.minor_deblur !== undefined) req.minor_deblur = input.minor_deblur;
  if (input.original_detail !== undefined) req.original_detail = input.original_detail;
  if (input.face_enhancement !== undefined) req.face_enhancement = input.face_enhancement;
  if (input.face_enhancement_strength !== undefined) req.face_enhancement_strength = input.face_enhancement_strength;
  if (input.face_enhancement_creativity !== undefined) req.face_enhancement_creativity = input.face_enhancement_creativity;
  if (input.subject_detection !== undefined) req.subject_detection = input.subject_detection as 'All' | 'Foreground' | 'Background';

  const startTime = Date.now();

  try {
    const { process_id } = await client.denoise(req);
    const status = await client.pollUntilComplete(process_id);
    const outputDir = path.join(os.tmpdir(), 'topaz-mcp');
    const outputPath = await client.downloadToFile(process_id, outputDir);

    const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);

    const summary = [
      `✅ Denoise complete`,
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
    return { content: [{ type: 'text', text: `Error denoising image: ${message}` }], isError: true };
  }
}
