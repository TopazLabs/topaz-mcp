import { z } from 'zod';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { TopazClient } from '../api/client.js';

export interface StatusToolInput {
  process_id: string;
}

export const STATUS_INPUT_SCHEMA = {
  process_id: z.string().describe('Process ID to check status for'),
};

export async function handleStatus(input: StatusToolInput, client: TopazClient): Promise<CallToolResult> {
  if (!input.process_id) {
    return { content: [{ type: 'text', text: 'Error: process_id is required.' }], isError: true };
  }

  try {
    const status = await client.getStatus(input.process_id);

    const lines = [
      `**Status:** ${status.status}`,
      `**Progress:** ${status.progress}%`,
      `**Model:** ${status.model ?? 'N/A'}`,
      `**Input:** ${status.input_width ?? '?'}×${status.input_height ?? '?'} ${status.input_format ?? ''}`,
      `**Output:** ${status.output_width ?? '?'}×${status.output_height ?? '?'} ${status.output_format ?? ''}`,
    ];

    if (status.eta > 0) lines.push(`**ETA:** ${status.eta}s`);

    return { content: [{ type: 'text', text: lines.join('\n') }] };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { content: [{ type: 'text', text: `Error checking status: ${message}` }], isError: true };
  }
}
