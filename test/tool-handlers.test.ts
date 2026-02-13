/**
 * Tests for src/tools/*.ts — tool handler functions
 *
 * We mock the TopazClient methods so no real API calls happen.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { TopazClient } from '../src/api/client.js';
import type { StatusResponse, DownloadResponse } from '../src/api/types.js';

// ---------------------------------------------------------------------------
// Helpers to build a mock TopazClient
// ---------------------------------------------------------------------------

function makeMockClient(overrides: Partial<TopazClient> = {}): TopazClient {
  return {
    enhance: vi.fn().mockResolvedValue({ process_id: 'pid-enhance', eta: 5 }),
    denoise: vi.fn().mockResolvedValue({ process_id: 'pid-denoise', eta: 5 }),
    sharpen: vi.fn().mockResolvedValue({ process_id: 'pid-sharpen', eta: 5 }),
    getStatus: vi.fn().mockResolvedValue({
      process_id: 'pid', status: 'Completed', progress: 100, eta: 0,
      input_width: 1920, input_height: 1080, input_format: 'jpeg',
      output_width: 3840, output_height: 2160, output_format: 'png',
      model: 'Standard V2', creation_time: 0, modification_time: 0,
    } satisfies StatusResponse),
    pollUntilComplete: vi.fn().mockResolvedValue({
      process_id: 'pid', status: 'Completed', progress: 100, eta: 0,
      input_width: 1920, input_height: 1080, input_format: 'jpeg',
      output_width: 3840, output_height: 2160, output_format: 'png',
      model: 'Standard V2', creation_time: 0, modification_time: 0,
    } satisfies StatusResponse),
    getDownloadUrl: vi.fn().mockResolvedValue({
      download_url: 'https://cdn.topaz.com/result.png',
      input_download_url: 'https://cdn.topaz.com/input.jpg',
      expiration: 9999999,
    } satisfies DownloadResponse),
    downloadToFile: vi.fn().mockResolvedValue('/tmp/topaz-mcp/topaz-pid-enhance.png'),
    ...overrides,
  } as unknown as TopazClient;
}

// ---------------------------------------------------------------------------
// enhance handler
// ---------------------------------------------------------------------------

describe('handleEnhance', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns success with file path on completion', async () => {
    const { handleEnhance } = await import('../src/tools/enhance.js');
    const mockClient = makeMockClient();

    const result = await handleEnhance({ image_url: 'https://example.com/photo.jpg' }, mockClient);

    expect(result.isError).toBeUndefined();
    const text = (result.content[0] as { type: string; text: string }).text;
    expect(text).toContain('Enhancement complete');
    expect(text).toContain('/tmp/topaz-mcp/topaz-pid-enhance.png');
  });

  it('returns error when no image_path or image_url', async () => {
    const { handleEnhance } = await import('../src/tools/enhance.js');
    const mockClient = makeMockClient();

    const result = await handleEnhance({}, mockClient);

    expect(result.isError).toBe(true);
    const text = (result.content[0] as { type: string; text: string }).text;
    expect(text).toContain('image_path or image_url');
  });

  it('returns error for unknown model name', async () => {
    const { handleEnhance } = await import('../src/tools/enhance.js');
    const mockClient = makeMockClient();

    const result = await handleEnhance(
      { image_url: 'https://example.com/photo.jpg', model: 'NonExistentModel' },
      mockClient,
    );

    expect(result.isError).toBe(true);
    const text = (result.content[0] as { type: string; text: string }).text;
    expect(text).toContain('Unknown model');
  });

  it('uses auto-selected model when model is omitted', async () => {
    const { handleEnhance } = await import('../src/tools/enhance.js');
    const mockClient = makeMockClient();

    await handleEnhance({ image_url: 'https://example.com/photo.jpg' }, mockClient);

    // Should have called enhance with Standard V2 (default)
    expect(mockClient.enhance).toHaveBeenCalledOnce();
    const enhanceArg = (mockClient.enhance as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(enhanceArg.model).toBe('Standard V2');
  });

  it('auto-selects CGI for digital art', async () => {
    const { handleEnhance } = await import('../src/tools/enhance.js');
    const mockClient = makeMockClient();

    await handleEnhance({ image_url: 'https://example.com/art.png', is_digital_art: true }, mockClient);

    const enhanceArg = (mockClient.enhance as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(enhanceArg.model).toBe('CGI');
  });

  it('wraps client errors in error result', async () => {
    const { handleEnhance } = await import('../src/tools/enhance.js');
    const mockClient = makeMockClient({
      enhance: vi.fn().mockRejectedValue(new Error('API exploded')),
    });

    const result = await handleEnhance({ image_url: 'https://example.com/photo.jpg' }, mockClient);

    expect(result.isError).toBe(true);
    const text = (result.content[0] as { type: string; text: string }).text;
    expect(text).toContain('API exploded');
  });
});

// ---------------------------------------------------------------------------
// denoise handler
// ---------------------------------------------------------------------------

describe('handleDenoise', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns error when no image provided', async () => {
    const { handleDenoise } = await import('../src/tools/denoise.js');
    const mockClient = makeMockClient();

    const result = await handleDenoise({}, mockClient);
    expect(result.isError).toBe(true);
  });

  it('validates model names and rejects unknown ones', async () => {
    const { handleDenoise } = await import('../src/tools/denoise.js');
    const mockClient = makeMockClient();

    const result = await handleDenoise(
      { image_url: 'https://example.com/photo.jpg', model: 'FakeModel' },
      mockClient,
    );

    expect(result.isError).toBe(true);
    const text = (result.content[0] as { type: string; text: string }).text;
    expect(text).toContain('Unknown denoise model');
  });

  it('accepts valid model names', async () => {
    const { handleDenoise } = await import('../src/tools/denoise.js');

    for (const model of ['Normal', 'Strong', 'Extreme', 'Nyx High Fidelity']) {
      const mockClient = makeMockClient();
      const result = await handleDenoise(
        { image_url: 'https://example.com/photo.jpg', model },
        mockClient,
      );
      expect(result.isError, `model "${model}" should be accepted`).toBeUndefined();
    }
  });
});

// ---------------------------------------------------------------------------
// sharpen handler
// ---------------------------------------------------------------------------

describe('handleSharpen', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns error when no image provided', async () => {
    const { handleSharpen } = await import('../src/tools/sharpen.js');
    const mockClient = makeMockClient();

    const result = await handleSharpen({}, mockClient);
    expect(result.isError).toBe(true);
  });

  it('validates model names and rejects unknown ones', async () => {
    const { handleSharpen } = await import('../src/tools/sharpen.js');
    const mockClient = makeMockClient();

    const result = await handleSharpen(
      { image_url: 'https://example.com/photo.jpg', model: 'NotReal' },
      mockClient,
    );

    expect(result.isError).toBe(true);
    const text = (result.content[0] as { type: string; text: string }).text;
    expect(text).toContain('Unknown sharpen model');
  });

  it('accepts valid sharpen model names', async () => {
    const { handleSharpen } = await import('../src/tools/sharpen.js');

    for (const model of ['Standard', 'Strong', 'Lens Blur', 'Motion Blur', 'Super Focus V2']) {
      const mockClient = makeMockClient();
      const result = await handleSharpen(
        { image_url: 'https://example.com/photo.jpg', model },
        mockClient,
      );
      expect(result.isError, `model "${model}" should be accepted`).toBeUndefined();
    }
  });
});

// ---------------------------------------------------------------------------
// status handler
// ---------------------------------------------------------------------------

describe('handleStatus', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns formatted status info', async () => {
    const { handleStatus } = await import('../src/tools/status.js');
    const mockClient = makeMockClient();

    const result = await handleStatus({ process_id: 'pid-123' }, mockClient);

    expect(result.isError).toBeUndefined();
    const text = (result.content[0] as { type: string; text: string }).text;
    expect(text).toContain('Completed');
    expect(text).toContain('100%');
    expect(text).toContain('Standard V2');
  });

  it('returns error when process_id is missing', async () => {
    const { handleStatus } = await import('../src/tools/status.js');
    const mockClient = makeMockClient();

    const result = await handleStatus({ process_id: '' }, mockClient);
    expect(result.isError).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// models handler
// ---------------------------------------------------------------------------

describe('handleModels', () => {
  it('returns all model categories', async () => {
    const { handleModels } = await import('../src/tools/models.js');

    const result = await handleModels();

    const text = (result.content[0] as { type: string; text: string }).text;
    expect(text).toContain('Enhance Models');
    expect(text).toContain('Sharpen Models');
    expect(text).toContain('Denoise Models');
    expect(text).toContain('Standard V2');
    expect(text).toContain('Super Focus V2');
    expect(text).toContain('Normal');
  });
});
