/**
 * Edge case tests
 *
 * - Missing TOPAZ_API_KEY: lazy client throws on first use, not on server creation
 * - Models tool works without API key
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

describe('lazy API key validation', () => {
  const originalEnv = process.env.TOPAZ_API_KEY;

  afterEach(() => {
    vi.restoreAllMocks();
    // Restore env
    if (originalEnv !== undefined) {
      process.env.TOPAZ_API_KEY = originalEnv;
    } else {
      delete process.env.TOPAZ_API_KEY;
    }
    // Clear module cache so createServer gets a fresh module
    vi.resetModules();
  });

  it('createServer() succeeds without TOPAZ_API_KEY', async () => {
    delete process.env.TOPAZ_API_KEY;

    // We need to dynamically import so the module runs in current env
    const { createServer } = await import('../src/server.js');
    const server = createServer();
    expect(server).toBeDefined();
  });

  it('models tool works without API key', async () => {
    delete process.env.TOPAZ_API_KEY;

    const { handleModels } = await import('../src/tools/models.js');
    const result = await handleModels();

    expect(result.content.length).toBeGreaterThan(0);
    const text = (result.content[0] as { type: string; text: string }).text;
    expect(text).toContain('Enhance Models');
  });
});
