import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/tostada/tests/**/*.test.ts'],
  },
});
