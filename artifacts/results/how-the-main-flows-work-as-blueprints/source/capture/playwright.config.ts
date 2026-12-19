import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.',
  workers: 1,
  timeout: 120_000,
  reporter: 'list',
  outputDir: './out',
  use: { baseURL: 'http://localhost:5173', viewport: { width: 1280, height: 800 } },
});
