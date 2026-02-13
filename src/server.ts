import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from '@modelcontextprotocol/ext-apps/server';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TopazClient } from './api/client.js';
import { handleEnhance, type EnhanceToolInput, ENHANCE_INPUT_SCHEMA } from './tools/enhance.js';
import { handleDenoise, type DenoiseToolInput, DENOISE_INPUT_SCHEMA } from './tools/denoise.js';
import { handleSharpen, type SharpenToolInput, SHARPEN_INPUT_SCHEMA } from './tools/sharpen.js';
import { handleStatus, type StatusToolInput, STATUS_INPUT_SCHEMA } from './tools/status.js';
import { handleModels, MODELS_INPUT_SCHEMA } from './tools/models.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST_APPS_DIR = path.join(__dirname, 'apps');

function readAppHtml(filename: string): string {
  return fs.readFileSync(path.join(DIST_APPS_DIR, filename), 'utf-8');
}

export function createServer(): McpServer {
  let client: TopazClient | undefined;

  function getClient(): TopazClient {
    if (!client) {
      const apiKey = process.env.TOPAZ_API_KEY;
      if (!apiKey) {
        throw new Error('TOPAZ_API_KEY environment variable is required. Set it before making API calls.');
      }
      client = new TopazClient({ apiKey });
    }
    return client;
  }

  const server = new McpServer(
    { name: 'topaz-mcp', version: '0.1.0' },
    { capabilities: { tools: {}, prompts: {}, resources: {} } },
  );

  // --- UI Resources ---
  const viewerUri = 'ui://enhance/viewer';

  registerAppResource(
    server,
    viewerUri,
    viewerUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async () => ({
      contents: [{ uri: viewerUri, mimeType: RESOURCE_MIME_TYPE, text: readAppHtml('viewer.html') }],
    }),
  );

  // --- Tools ---

  registerAppTool(
    server,
    'enhance',
    {
      title: 'Enhance Image',
      description: 'Enhance an image using Topaz Labs AI. Upscales, denoises, sharpens, and enhances faces.',
      inputSchema: ENHANCE_INPUT_SCHEMA,
      _meta: { ui: { resourceUri: viewerUri } },
    },
    async (args: Record<string, unknown>) => handleEnhance(args as unknown as EnhanceToolInput, getClient()),
  );

  server.tool(
    'denoise',
    'Remove noise from an image using Topaz Labs AI.',
    DENOISE_INPUT_SCHEMA,
    async (args: Record<string, unknown>) => handleDenoise(args as unknown as DenoiseToolInput, getClient()),
  );

  server.tool(
    'sharpen',
    'Sharpen and deblur an image using Topaz Labs AI.',
    SHARPEN_INPUT_SCHEMA,
    async (args: Record<string, unknown>) => handleSharpen(args as unknown as SharpenToolInput, getClient()),
  );

  server.tool(
    'status',
    'Check the status of a Topaz Labs enhancement job.',
    STATUS_INPUT_SCHEMA,
    async (args: Record<string, unknown>) => handleStatus(args as unknown as StatusToolInput, getClient()),
  );

  server.tool(
    'models',
    'List all available Topaz Labs AI models with descriptions and capabilities.',
    MODELS_INPUT_SCHEMA,
    async () => handleModels(),
  );

  // --- Prompts ---

  server.prompt(
    'enhance-photo',
    'Guided photo enhancement — analyzes the image and picks the best model and settings',
    () => ({
      messages: [{
        role: 'user' as const,
        content: {
          type: 'text' as const,
          text: 'Enhance this photo using the Topaz Labs API. Analyze the image to determine the best model and settings, then process it.',
        },
      }],
    }),
  );

  server.prompt(
    'restore-old',
    'Restore an old or damaged photo with AI enhancement and face recovery',
    () => ({
      messages: [{
        role: 'user' as const,
        content: {
          type: 'text' as const,
          text: 'Restore this old or damaged photo. Use the Recovery V2 model with face enhancement enabled.',
        },
      }],
    }),
  );

  server.prompt(
    'upscale-art',
    'Upscale digital artwork or illustrations while preserving artistic style',
    () => ({
      messages: [{
        role: 'user' as const,
        content: {
          type: 'text' as const,
          text: 'Upscale this digital artwork. Use the CGI model to preserve the artistic style.',
        },
      }],
    }),
  );

  return server;
}
