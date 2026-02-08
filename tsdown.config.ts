import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['packages/tostada/bin.ts'],
  outDir: 'packages/tostada/dist',
  format: 'esm',
  clean: true,
  external: ['@clack/prompts'],
});
