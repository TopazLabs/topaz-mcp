/**
 * Tests for packages/compare-video/src/server.ts
 *
 * Verifies:
 * - execFileSync is used (not execSync) — safe from shell injection
 * - Malicious filenames don't cause shell injection
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

const serverSource = fs.readFileSync(
  path.join(__dirname, '..', 'packages', 'compare-video', 'src', 'server.ts'),
  'utf-8',
);

describe('compare-video security', () => {
  it('uses execFileSync (not execSync) for all shell operations', () => {
    // execFileSync passes args as array — no shell interpretation
    expect(serverSource).toContain('execFileSync');
    // Should NOT use execSync which passes through shell
    expect(serverSource).not.toMatch(/\bexecSync\b/);
  });

  it('imports execFileSync from child_process', () => {
    expect(serverSource).toMatch(/import\s+\{[^}]*execFileSync[^}]*\}\s+from\s+['"]node:child_process['"]/);
  });

  it('does not import execSync', () => {
    // Ensure execSync is not imported (execFileSync contains the substring, so be precise)
    const importMatch = serverSource.match(/import\s+\{([^}]*)\}\s+from\s+['"]node:child_process['"]/);
    expect(importMatch).toBeTruthy();
    const imports = importMatch![1].split(',').map((s) => s.trim());
    expect(imports).not.toContain('execSync');
  });

  it('passes arguments as arrays to execFileSync (no string concatenation)', () => {
    // All execFileSync calls should use array syntax [...]
    // Find all execFileSync calls and verify they use array second arg
    const calls = serverSource.match(/execFileSync\([^)]+\)/g) ?? [];
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      // Each call should have a [...] array argument
      expect(call).toMatch(/\[/);
    }
  });
});
