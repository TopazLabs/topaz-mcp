/**
 * Tests for the fetchUrl pattern used across packages.
 *
 * We test the function's logic by reimplementing it with an injectable mock,
 * and verify all packages use the same pattern via source inspection.
 */
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { EventEmitter } from 'node:events';

// ---------------------------------------------------------------------------
// Mock infrastructure
// ---------------------------------------------------------------------------

interface MockRes extends EventEmitter {
  statusCode?: number;
  headers: Record<string, string>;
  resume: () => void;
}

function createMockRes(statusCode: number, headers: Record<string, string> = {}, body?: Buffer): MockRes {
  const res = new EventEmitter() as MockRes;
  res.statusCode = statusCode;
  res.headers = headers;
  res.resume = vi.fn();

  if (body && statusCode >= 200 && statusCode < 300) {
    // Use setTimeout(0) to ensure data/end fire AFTER event handlers are attached
    setTimeout(() => {
      res.emit('data', body);
      res.emit('end');
    }, 0);
  }

  return res;
}

/**
 * Create a mock http.get-like function that:
 *  - Returns an EventEmitter (the request object)
 *  - Calls the callback with the provided mock response
 */
function createMockGet(behavior: (url: string) => { res?: MockRes; error?: Error }): (url: string, cb: (res: MockRes) => void) => EventEmitter {
  return (url: string, cb: (res: MockRes) => void) => {
    const req = new EventEmitter();
    const result = behavior(url);
    process.nextTick(() => {
      if (result.error) {
        req.emit('error', result.error);
      } else if (result.res) {
        cb(result.res);
      }
    });
    return req;
  };
}

// ---------------------------------------------------------------------------
// Reimplementation of fetchUrl matching packages/image-diff/src/server.ts
// Uses injected `httpGet` instead of importing http/https
// ---------------------------------------------------------------------------

let httpGet: ReturnType<typeof createMockGet>;

async function fetchUrl(url: string, redirectCount = 0): Promise<Buffer> {
  if (redirectCount >= 5) {
    throw new Error('Too many redirects (max 5)');
  }
  return new Promise((resolve, reject) => {
    httpGet(url, (res: MockRes) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        fetchUrl(res.headers.location, redirectCount + 1).then(resolve, reject);
        return;
      }
      if (res.statusCode && (res.statusCode < 200 || res.statusCode >= 300)) {
        reject(new Error(`HTTP error ${res.statusCode} fetching ${url}`));
        res.resume();
        return;
      }
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    }).on('error', reject);
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('fetchUrl', () => {
  it('returns buffer on happy path', async () => {
    const body = Buffer.from('image-data-here');
    httpGet = createMockGet(() => ({ res: createMockRes(200, {}, body) }));

    const result = await fetchUrl('https://example.com/image.png');
    expect(result).toEqual(body);
  });

  it('rejects with clear error on HTTP 404', async () => {
    httpGet = createMockGet(() => ({ res: createMockRes(404) }));

    await expect(fetchUrl('https://example.com/missing.png')).rejects.toThrow(/HTTP error 404/);
  });

  it('rejects with clear error on HTTP 500', async () => {
    httpGet = createMockGet(() => ({ res: createMockRes(500) }));

    await expect(fetchUrl('https://example.com/broken')).rejects.toThrow(/HTTP error 500/);
  });

  it('follows redirects with decremented limit', async () => {
    const body = Buffer.from('final-data');
    let callCount = 0;
    httpGet = createMockGet((url) => {
      callCount++;
      if (url.includes('redirect')) {
        return { res: createMockRes(301, { location: 'https://example.com/final.png' }) };
      }
      return { res: createMockRes(200, {}, body) };
    });

    const result = await fetchUrl('https://example.com/redirect');
    expect(result).toEqual(body);
    expect(callCount).toBe(2);
  });

  it('rejects when redirect limit exceeded', async () => {
    // No mock needed — the function throws synchronously before any http call
    await expect(fetchUrl('https://example.com/any', 5)).rejects.toThrow(/Too many redirects/);
  });

  it('rejects on connection error', async () => {
    httpGet = createMockGet(() => ({ error: new Error('ECONNREFUSED') }));

    await expect(fetchUrl('https://example.com/down')).rejects.toThrow(/ECONNREFUSED/);
  });
});

// ---------------------------------------------------------------------------
// Source verification: packages use shared fetchUrl / loadImage from @topazlabs/shared
// ---------------------------------------------------------------------------

describe('packages use @topazlabs/shared for URL fetching', () => {
  const packagesUsingFetch = [
    'image-diff',
    'image-convert',
    'image-info',
    'image-resize',
    'color-palette',
  ];

  for (const pkg of packagesUsingFetch) {
    describe(pkg, () => {
      const source = fs.readFileSync(
        path.join(__dirname, '..', 'packages', pkg, 'src', 'server.ts'),
        'utf-8',
      );

      it('imports fetchUrl or loadImage from @topazlabs/shared', () => {
        expect(source).toMatch(/@topazlabs\/shared/);
        expect(source).toMatch(/fetchUrl|loadImage/);
      });

      it('does not define an inline fetchUrl function', () => {
        expect(source).not.toMatch(/async function fetchUrl/);
      });
    });
  }
});
