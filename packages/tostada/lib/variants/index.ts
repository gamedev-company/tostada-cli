import sveltekit from './sveltekit.ts';
import sveltekitSv from './sveltekit-sv.ts';
import sveltekitThrelte from './sveltekit-threlte.ts';
import reactShadcn from './react-shadcn.ts';
import type { Variant } from './_engine/common.ts';

/** All available client variants, in display order. */
export const variantRegistry: Variant[] = [
  sveltekitThrelte,
  sveltekit,
  sveltekitSv,
  reactShadcn,
];

export type { Variant } from './_engine/common.ts';

/** Look up a variant by id; returns undefined if not found. */
export function findVariant(id: string): Variant | undefined {
  return variantRegistry.find((v) => v.id === id);
}

/** Return the default variant (back-compat fallback when --variant is omitted). */
export function defaultVariant(): Variant {
  const fallback = variantRegistry.find((v) => v.default);
  if (!fallback) {
    throw new Error('variantRegistry has no default variant');
  }
  return fallback;
}

/** Filter the addon registry down to addons allowed by this variant. */
export function filterAddons<T extends { id: string }>(
  addons: T[],
  variant: Variant,
): T[] {
  const allowed = new Set(variant.allowed_addons);
  return addons.filter((a) => allowed.has(a.id));
}
