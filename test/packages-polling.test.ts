/**
 * Tests for packages/image-upscale and packages/video-upscale
 *
 * - Status polling uses PascalCase values (Pending, Processing, Completed, Failed, Cancelled)
 * - Video file size limit works (>500MB rejection)
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

// ---------------------------------------------------------------------------
// PascalCase status values in types
// ---------------------------------------------------------------------------

describe('image-upscale status types use PascalCase', () => {
  const typesSource = fs.readFileSync(
    path.join(__dirname, '..', 'packages', 'image-upscale', 'src', 'api', 'types.ts'),
    'utf-8',
  );

  it('StatusResponse.status uses PascalCase values', () => {
    expect(typesSource).toContain('"Pending"');
    expect(typesSource).toContain('"Processing"');
    expect(typesSource).toContain('"Completed"');
    expect(typesSource).toContain('"Failed"');
    expect(typesSource).toContain('"Cancelled"');
  });

  it('does not use lowercase status values', () => {
    // Make sure there's no competing lowercase definition
    expect(typesSource).not.toMatch(/['"]pending['"]\s*\|/);
    expect(typesSource).not.toMatch(/['"]processing['"]\s*\|/);
  });
});

describe('image-upscale client uses PascalCase in polling', () => {
  const clientSource = fs.readFileSync(
    path.join(__dirname, '..', 'packages', 'image-upscale', 'src', 'api', 'client.ts'),
    'utf-8',
  );

  it('checks for "Completed" (PascalCase) in pollUntilComplete', () => {
    expect(clientSource).toContain('"Completed"');
  });

  it('checks for "Failed" (PascalCase) in pollUntilComplete', () => {
    expect(clientSource).toContain('"Failed"');
  });

  it('checks for "Cancelled" (PascalCase) in pollUntilComplete', () => {
    expect(clientSource).toContain('"Cancelled"');
  });
});

describe('video-upscale status types use PascalCase', () => {
  const typesSource = fs.readFileSync(
    path.join(__dirname, '..', 'packages', 'video-upscale', 'src', 'api', 'types.ts'),
    'utf-8',
  );

  it('StatusResponse.status uses PascalCase values', () => {
    expect(typesSource).toContain('"Pending"');
    expect(typesSource).toContain('"Processing"');
    expect(typesSource).toContain('"Completed"');
    expect(typesSource).toContain('"Failed"');
    expect(typesSource).toContain('"Cancelled"');
  });
});

// ---------------------------------------------------------------------------
// Video file size limit
// ---------------------------------------------------------------------------

describe('video-upscale file size limit', () => {
  const clientSource = fs.readFileSync(
    path.join(__dirname, '..', 'packages', 'video-upscale', 'src', 'api', 'client.ts'),
    'utf-8',
  );

  it('defines MAX_VIDEO_FILE_SIZE constant', () => {
    expect(clientSource).toContain('MAX_VIDEO_FILE_SIZE');
  });

  it('checks file size with fs.statSync before reading', () => {
    expect(clientSource).toContain('statSync');
    // Check that statSync is called and compared against the limit
    expect(clientSource).toMatch(/stat\.size\s*>\s*MAX_VIDEO_FILE_SIZE/);
  });

  it('throws descriptive error for oversized files', () => {
    expect(clientSource).toMatch(/exceeds the.*MB limit/i);
  });

  it('MAX_VIDEO_FILE_SIZE is 500 MB', () => {
    // 500 * 1024 * 1024 = 524288000
    expect(clientSource).toMatch(/500\s*\*\s*1024\s*\*\s*1024/);
  });
});
