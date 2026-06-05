import { describe, expect, it } from 'vitest';
import { addonRegistry } from '../lib/addons/index.ts';
import {
  defaultVariant,
  filterAddons,
  findVariant,
  variantRegistry,
} from '../lib/variants/index.ts';

describe('variantRegistry', () => {
  it('contains the four expected variants', () => {
    const ids = variantRegistry.map((v) => v.id).sort();
    expect(ids).toEqual([
      'react-shadcn',
      'sveltekit',
      'sveltekit-sv',
      'sveltekit-threlte',
    ]);
  });

  it('every variant has a non-empty name and description', () => {
    for (const v of variantRegistry) {
      expect(v.name).toBeTruthy();
      expect(v.description).toBeTruthy();
    }
  });

  it('every variant either ships a template_dir or a scaffold', () => {
    for (const v of variantRegistry) {
      const hasSource = v.template_dir || v.scaffold?.commands?.length;
      expect(hasSource, `variant ${v.id} has no template_dir or scaffold`).toBeTruthy();
    }
  });

  it('exactly one variant is marked default', () => {
    const defaults = variantRegistry.filter((v) => v.default);
    expect(defaults.length).toBe(1);
  });

  it('every default_addons id is in allowed_addons', () => {
    for (const v of variantRegistry) {
      for (const id of v.default_addons) {
        expect(v.allowed_addons, `variant ${v.id} defaults ${id} but does not allow it`).toContain(id);
      }
    }
  });
});

describe('defaultVariant', () => {
  it('returns sveltekit-threlte for back-compat', () => {
    expect(defaultVariant().id).toBe('sveltekit-threlte');
  });
});

describe('findVariant', () => {
  it('returns the variant when id matches', () => {
    expect(findVariant('sveltekit')?.id).toBe('sveltekit');
    expect(findVariant('react-shadcn')?.id).toBe('react-shadcn');
  });

  it('returns undefined for unknown id', () => {
    expect(findVariant('nonexistent')).toBeUndefined();
  });
});

describe('filterAddons', () => {
  it('keeps only addons listed in the variant', () => {
    const threlteVariant = findVariant('sveltekit-threlte')!;
    const filtered = filterAddons(addonRegistry, threlteVariant);
    const ids = filtered.map((a) => a.id).sort();
    expect(ids).toEqual(['docker', 'model_pipeline', 'threlte']);
  });

  it('returns only docker for the plain sveltekit variant', () => {
    const plain = findVariant('sveltekit')!;
    const filtered = filterAddons(addonRegistry, plain);
    expect(filtered.map((a) => a.id)).toEqual(['docker']);
  });

  it('returns empty when the variant allows no addons', () => {
    const dummy = { id: 'x', name: '', description: '', allowed_addons: [], default_addons: [] };
    const filtered = filterAddons(addonRegistry, dummy as Parameters<typeof filterAddons>[1]);
    expect(filtered).toEqual([]);
  });
});
