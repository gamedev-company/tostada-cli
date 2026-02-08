import { defineAddon } from './_engine/common.ts';

export default defineAddon({
  id: 'model_pipeline',
  name: 'Model Build Pipeline',
  description: 'GLTF/GLB → Svelte component pipeline',
  default: true,
  depends_on: ['threlte'],
  when_enabled: {},
  when_disabled: {
    file_delete: ['scripts/build-models.sh'],
    makefile_remove_targets: ['models.build', 'models.clean'],
  },
});
