import { defineAddon } from './_engine/common.ts';

export default defineAddon({
  id: 'threlte',
  name: 'Threlte / Three.js',
  description: '3D scene rendering via Threlte',
  default: true,
  depends_on: [],
  when_enabled: {},
  when_disabled: {
    npm_remove: ['@threlte/core', '@threlte/extras', 'three'],
    npm_dev_remove: ['@types/three'],
    file_replace: [
      { target: 'client/src/routes/+page.svelte', template: 'page_default.svelte' },
    ],
    file_delete: ['client/src/routes/Scene.svelte'],
  },
});
