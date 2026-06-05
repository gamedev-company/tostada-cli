import { defineVariant } from './_engine/common.ts';

export default defineVariant({
  id: 'sveltekit-sv',
  name: 'SvelteKit (via `npx sv create`)',
  description: 'Interactive SvelteKit scaffold with official adders, post-wired to Phoenix',
  scaffold: {
    commands: [
      {
        cmd: 'npx',
        args: ['sv@latest', 'create', 'client', '--no-install'],
      },
    ],
    post_overlay_dir: 'sveltekit-sv',
    post_overlay_deps: {
      dependencies: {
        phoenix: '^1.8.3',
      },
      devDependencies: {
        '@sveltejs/adapter-static': '^3.0.10',
      },
    },
  },
  allowed_addons: ['docker'],
  default_addons: [],
});
