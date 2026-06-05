import { defineVariant } from './_engine/common.ts';

export default defineVariant({
  id: 'sveltekit',
  name: 'SvelteKit',
  description: 'Plain SvelteKit client wired to the Phoenix backend',
  template_dir: 'sveltekit',
  allowed_addons: ['docker'],
  default_addons: [],
});
