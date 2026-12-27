import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: './tests/mongo.setup.ts',
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
