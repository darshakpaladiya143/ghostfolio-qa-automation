import { defineConfig } from '@playwright/test';

import baseConfig from './playwright.config';
import { STORAGE_STATE_FILE } from './src/config/env';

/**
 * Demo mode: a visible, maximised browser that performs each action slowly,
 * one test at a time, so an audience can follow what the test is doing.
 *
 *   npm run demo            all UI tests
 *   npm run demo -- auth    only spec files whose name contains "auth"
 *
 * Change the pace with DEMO_SLOW_MS (milliseconds between actions).
 */
const slowMo = Number(process.env.DEMO_SLOW_MS ?? 1200);
// Read by the fixtures to hold the final screen of each test for a moment.
process.env.DEMO_MODE = '1';

export default defineConfig({
  ...baseConfig,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 5 * 60_000,
  expect: { timeout: 20_000 },
  projects: [
    { name: 'setup', testMatch: /global\.setup\.ts/ },
    {
      name: 'ui',
      testDir: './tests/ui',
      dependencies: ['setup'],
      use: {
        headless: false,
        // viewport: null lets the page fill the maximised window.
        viewport: null,
        storageState: STORAGE_STATE_FILE,
        launchOptions: { slowMo, args: ['--start-maximized'] },
        video: 'off'
      }
    }
  ]
});
