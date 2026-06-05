import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { exec, resolveCwd } from '../lib/core/exec.ts';

describe('exec', () => {
  it('resolves on a zero exit code', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'tostada-exec-'));
    try {
      await expect(exec('true', [], { cwd: tmp })).resolves.toBeUndefined();
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects on a non-zero exit code', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'tostada-exec-'));
    try {
      await expect(exec('false', [], { cwd: tmp })).rejects.toThrow(/exited with code/);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects when cwd does not exist', async () => {
    await expect(
      exec('true', [], { cwd: '/nonexistent/path/never/exists' }),
    ).rejects.toThrow(/cwd does not exist/);
  });

  it('rejects when command is not found', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'tostada-exec-'));
    try {
      await expect(
        exec('definitely-not-a-real-command-xyz', [], { cwd: tmp }),
      ).rejects.toThrow(/failed to spawn/);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('resolveCwd', () => {
  it('returns project root when relative is undefined', () => {
    expect(resolveCwd('/tmp/project')).toBe('/tmp/project');
  });

  it('joins relative path onto project root', () => {
    expect(resolveCwd('/tmp/project', 'client')).toBe('/tmp/project/client');
  });
});
