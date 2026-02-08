import { describe, expect, it } from 'vitest';
import { defineAddon } from '../lib/addons/_engine/common.ts';
import { resolveDependencies } from '../lib/addons/_engine/add.ts';
import type { Addon } from '../lib/addons/_engine/common.ts';

const threlte = defineAddon({
  id: 'threlte',
  name: 'Threlte',
  description: '3D scene',
  default: true,
  depends_on: [],
  when_enabled: {},
  when_disabled: { npm_remove: ['three'] },
});

const modelPipeline = defineAddon({
  id: 'model_pipeline',
  name: 'Model Pipeline',
  description: 'GLTF pipeline',
  default: true,
  depends_on: ['threlte'],
  when_enabled: {},
  when_disabled: { file_delete: ['scripts/build-models.sh'] },
});

const docker = defineAddon({
  id: 'docker',
  name: 'Docker',
  description: 'Docker support',
  default: false,
  depends_on: [],
  when_enabled: { file_copy: [{ source: 'Dockerfile', dest: 'Dockerfile' }] },
  when_disabled: {},
});

const addons: Addon[] = [threlte, modelPipeline, docker];

describe('resolveDependencies', () => {
  it('keeps all enabled when deps are met', () => {
    const result = resolveDependencies(addons, new Set(['threlte', 'model_pipeline']));
    expect(result).toEqual(new Set(['threlte', 'model_pipeline']));
  });

  it('auto-disables addon when dependency is missing', () => {
    const result = resolveDependencies(addons, new Set(['model_pipeline']));
    expect(result).toEqual(new Set());
  });

  it('handles no addons enabled', () => {
    const result = resolveDependencies(addons, new Set());
    expect(result).toEqual(new Set());
  });

  it('keeps independent addons enabled', () => {
    const result = resolveDependencies(addons, new Set(['docker']));
    expect(result).toEqual(new Set(['docker']));
  });
});

describe('defineAddon', () => {
  it('returns the addon as-is', () => {
    expect(threlte.id).toBe('threlte');
    expect(modelPipeline.depends_on).toEqual(['threlte']);
  });
});
