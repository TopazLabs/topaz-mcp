/**
 * Tests for src/api/client.ts — TopazClient
 *
 * All network calls are mocked via vi.stubGlobal('fetch', ...).
 * File-system calls are mocked where needed.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TopazClient, TopazApiError } from '../src/api/client.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function textResponse(body: string, status: number): Response {
  return new Response(body, { status });
}

function binaryResponse(buf: Buffer, contentType = 'image/png'): Response {
  return new Response(buf, { status: 200, headers: { 'Content-Type': contentType } });
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

let client: TopazClient;

beforeEach(() => {
  client = new TopazClient({ apiKey: 'test-key-123', pollIntervalMs: 0, timeoutMs: 500 });
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// 1. Correct endpoints called
// ---------------------------------------------------------------------------

describe('endpoint routing', () => {
  it('enhance with standard model calls /enhance/async', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      jsonResponse({ process_id: 'pid-1', eta: 10 }),
    );
    vi.stubGlobal('fetch', mockFetch);

    await client.enhance({ model: 'Standard V2' });
    expect(mockFetch).toHaveBeenCalledOnce();
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain('/enhance/async');
    expect(url).not.toContain('/enhance-gen/');
  });

  it('enhance with generative model calls /enhance-gen/async', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      jsonResponse({ process_id: 'pid-2', eta: 30 }),
    );
    vi.stubGlobal('fetch', mockFetch);

    await client.enhance({ model: 'Recovery V2' });
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain('/enhance-gen/async');
  });

  for (const model of ['Redefine', 'Standard MAX', 'Wonder', 'Bloom'] as const) {
    it(`enhance with generative model "${model}" routes to /enhance-gen/async`, async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        jsonResponse({ process_id: `pid-${model}`, eta: 20 }),
      );
      vi.stubGlobal('fetch', mockFetch);

      await client.enhance({ model });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('/enhance-gen/async');
    });
  }

  for (const model of ['Standard V2', 'Low Resolution V2', 'CGI', 'High Fidelity V2', 'Text Refine'] as const) {
    it(`enhance with standard model "${model}" routes to /enhance/async`, async () => {
      const mockFetch = vi.fn().mockResolvedValue(
        jsonResponse({ process_id: `pid-${model}`, eta: 5 }),
      );
      vi.stubGlobal('fetch', mockFetch);

      await client.enhance({ model });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('/enhance/async');
      expect(url).not.toContain('/enhance-gen/');
    });
  }

  it('denoise always calls /denoise/async', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      jsonResponse({ process_id: 'pid-d', eta: 5 }),
    );
    vi.stubGlobal('fetch', mockFetch);

    await client.denoise({ model: 'Strong' });
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain('/denoise/async');
  });

  it('sharpen with standard model calls /sharpen/async', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      jsonResponse({ process_id: 'pid-s', eta: 5 }),
    );
    vi.stubGlobal('fetch', mockFetch);

    await client.sharpen({ model: 'Standard' });
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain('/sharpen/async');
    expect(url).not.toContain('/sharpen-gen/');
  });

  it('sharpen with Super Focus V2 calls /sharpen-gen/async', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      jsonResponse({ process_id: 'pid-sf', eta: 20 }),
    );
    vi.stubGlobal('fetch', mockFetch);

    await client.sharpen({ model: 'Super Focus V2' });
    const url = mockFetch.mock.calls[0][0] as string;
    expect(url).toContain('/sharpen-gen/async');
  });
});

// ---------------------------------------------------------------------------
// 2. Headers include API key
// ---------------------------------------------------------------------------

describe('headers', () => {
  it('sends X-API-Key header on submit', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      jsonResponse({ process_id: 'pid', eta: 1 }),
    );
    vi.stubGlobal('fetch', mockFetch);

    await client.enhance({ model: 'Standard V2' });
    const opts = mockFetch.mock.calls[0][1] as RequestInit;
    expect((opts.headers as Record<string, string>)['X-API-Key']).toBe('test-key-123');
  });

  it('sends X-API-Key header on status check', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      jsonResponse({ process_id: 'pid', status: 'Completed', progress: 100, eta: 0, creation_time: 0, modification_time: 0 }),
    );
    vi.stubGlobal('fetch', mockFetch);

    await client.getStatus('pid');
    const opts = mockFetch.mock.calls[0][1] as RequestInit;
    expect((opts.headers as Record<string, string>)['X-API-Key']).toBe('test-key-123');
  });
});

// ---------------------------------------------------------------------------
// 3. Form data construction with image buffer
// ---------------------------------------------------------------------------

describe('form data with image buffer', () => {
  it('appends image blob and model param to FormData', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      jsonResponse({ process_id: 'pid', eta: 1 }),
    );
    vi.stubGlobal('fetch', mockFetch);

    const imageBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47]); // PNG magic bytes
    await client.enhance({
      model: 'Standard V2',
      image: imageBuffer,
      image_filename: 'test.png',
    });

    const opts = mockFetch.mock.calls[0][1] as RequestInit;
    expect(opts.body).toBeInstanceOf(FormData);
    const form = opts.body as FormData;
    expect(form.has('image')).toBe(true);
    expect(form.get('model')).toBe('Standard V2');
  });
});

// ---------------------------------------------------------------------------
// 4. Status polling: pending → processing → completed
// ---------------------------------------------------------------------------

describe('status polling', () => {
  it('polls through pending/processing until completed', async () => {
    const statuses = [
      { process_id: 'pid', status: 'Pending', progress: 0, eta: 10, creation_time: 0, modification_time: 0 },
      { process_id: 'pid', status: 'Processing', progress: 50, eta: 5, creation_time: 0, modification_time: 0 },
      { process_id: 'pid', status: 'Completed', progress: 100, eta: 0, creation_time: 0, modification_time: 0 },
    ];
    let callIdx = 0;
    const mockFetch = vi.fn().mockImplementation(() => {
      return Promise.resolve(jsonResponse(statuses[Math.min(callIdx++, statuses.length - 1)]));
    });
    vi.stubGlobal('fetch', mockFetch);

    const result = await client.pollUntilComplete('pid');
    expect(result.status).toBe('Completed');
    expect(callIdx).toBe(3);
  });

  it('calls onProgress callback', async () => {
    const statuses = [
      { process_id: 'pid', status: 'Pending', progress: 0, eta: 10, creation_time: 0, modification_time: 0 },
      { process_id: 'pid', status: 'Completed', progress: 100, eta: 0, creation_time: 0, modification_time: 0 },
    ];
    let callIdx = 0;
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() =>
      Promise.resolve(jsonResponse(statuses[Math.min(callIdx++, statuses.length - 1)])),
    ));

    const progressStatuses: string[] = [];
    await client.pollUntilComplete('pid', (s) => progressStatuses.push(s.status));
    expect(progressStatuses).toEqual(['Pending', 'Completed']);
  });

  it('throws on timeout', async () => {
    // Client configured with timeoutMs: 500, pollIntervalMs: 0
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => {
      return Promise.resolve(
        jsonResponse({ process_id: 'pid', status: 'Processing', progress: 50, eta: 999, creation_time: 0, modification_time: 0 }),
      );
    }));

    // Override timeout to something tiny
    const fastClient = new TopazClient({ apiKey: 'k', pollIntervalMs: 10, timeoutMs: 50 });
    await expect(fastClient.pollUntilComplete('pid')).rejects.toThrow(/timed out/);
  });

  it('throws on failure status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      jsonResponse({ process_id: 'pid', status: 'Failed', progress: 0, eta: 0, creation_time: 0, modification_time: 0 }),
    ));

    await expect(client.pollUntilComplete('pid')).rejects.toThrow(/failed/i);
  });

  it('throws on cancelled status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      jsonResponse({ process_id: 'pid', status: 'Cancelled', progress: 0, eta: 0, creation_time: 0, modification_time: 0 }),
    ));

    await expect(client.pollUntilComplete('pid')).rejects.toThrow(/cancelled/i);
  });
});

// ---------------------------------------------------------------------------
// 5. Two-step download: gets URL then fetches file
// ---------------------------------------------------------------------------

describe('downloadToFile', () => {
  it('fetches download URL first, then downloads file', async () => {
    const fakeImage = Buffer.from('fake-png-data');
    const mockFetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/download/')) {
        return Promise.resolve(jsonResponse({ download_url: 'https://cdn.topaz.com/result.png', expiration: 9999 }));
      }
      // Second call is the actual download
      return Promise.resolve(binaryResponse(fakeImage, 'image/png'));
    });
    vi.stubGlobal('fetch', mockFetch);

    // Use a real tmp dir — downloadToFile will mkdirSync and writeFileSync
    const os = await import('node:os');
    const path = await import('node:path');
    const fs = await import('node:fs');
    const tmpDir = path.join(os.tmpdir(), `topaz-test-${Date.now()}`);

    try {
      const filepath = await client.downloadToFile('pid-123', tmpDir);
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(mockFetch.mock.calls[0][0]).toContain('/download/pid-123');
      expect(mockFetch.mock.calls[1][0]).toBe('https://cdn.topaz.com/result.png');
      expect(filepath).toContain('topaz-pid-123.png');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('uses correct extension based on content-type', async () => {
    const mockFetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/download/')) {
        return Promise.resolve(jsonResponse({ download_url: 'https://cdn.topaz.com/result.jpg', expiration: 9999 }));
      }
      return Promise.resolve(binaryResponse(Buffer.from('jpg'), 'image/jpeg'));
    });
    vi.stubGlobal('fetch', mockFetch);

    const os = await import('node:os');
    const path = await import('node:path');
    const fs = await import('node:fs');
    const tmpDir = path.join(os.tmpdir(), `topaz-test-ext-${Date.now()}`);

    try {
      const filepath = await client.downloadToFile('pid-jpg', tmpDir);
      expect(filepath).toContain('.jpg');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

// ---------------------------------------------------------------------------
// 6. Submit error handling
// ---------------------------------------------------------------------------

describe('submit error handling', () => {
  it('throws TopazApiError on non-ok response', async () => {
    // Each call needs a fresh Response (body is consumed on first read)
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() =>
      Promise.resolve(textResponse('Bad Request', 400)),
    ));

    await expect(client.enhance({ model: 'Standard V2' })).rejects.toThrow(TopazApiError);

    // Create a fresh mock for the second assertion
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() =>
      Promise.resolve(textResponse('Bad Request', 400)),
    ));
    await expect(client.enhance({ model: 'Standard V2' })).rejects.toThrow(/400/);
  });

  it('throws when no process_id in response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ eta: 5 })));

    await expect(client.enhance({ model: 'Standard V2' })).rejects.toThrow(/process_id/i);
  });
});
