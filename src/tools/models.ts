import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { ENHANCE_MODELS, SHARPEN_MODELS, DENOISE_MODELS } from '../api/models.js';

export const MODELS_INPUT_SCHEMA = {};

export async function handleModels(): Promise<CallToolResult> {
  const lines: string[] = ['# Available Topaz Labs AI Models\n'];

  lines.push('## Enhance Models');
  for (const [name, info] of Object.entries(ENHANCE_MODELS)) {
    lines.push(`- **${name}** (${info.type}) — ${info.description}. Best for: ${info.bestFor}`);
  }

  lines.push('\n## Sharpen Models');
  for (const [name, info] of Object.entries(SHARPEN_MODELS)) {
    lines.push(`- **${name}** (${info.type}) — ${info.description}. Best for: ${info.bestFor}`);
  }

  lines.push('\n## Denoise Models');
  for (const [name, info] of Object.entries(DENOISE_MODELS)) {
    lines.push(`- **${name}** (${info.type}) — ${info.description}. Best for: ${info.bestFor}`);
  }

  return { content: [{ type: 'text', text: lines.join('\n') }] };
}
