import { defineVariant } from './_engine/common.ts';

export default defineVariant({
  id: 'sveltekit-threlte',
  name: 'SvelteKit + Threlte 3D',
  description: 'SvelteKit with Threlte for 3D rendering and the GLTF model pipeline',
  default: true,
  template_dir: 'sveltekit-threlte',
  allowed_addons: ['threlte', 'model_pipeline', 'docker'],
  default_addons: ['threlte', 'model_pipeline'],
});
