import { defineConfig, devices } from '@playwright/test';

import { env, STORAGE_STATE_FILE } from './src/config/env';

/**
 * Projects map to test layers. "unit" runs offline; every other project needs
 * the Ghostfolio stack (npm run app:up) and depends on the "setup" project,
 * which signs in once and shares the session.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['allure-playwright', { resultsDir: 'allure-results' }]
  ],
  use: {
    baseURL: env.baseUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  },
  projects: [
    { name: 'unit', testMatch: /.*\.unit\.spec\.ts/ },
    { name: 'setup', testMatch: /global\.setup\.ts/ },
    { name: 'api', testDir: './tests/api', dependencies: ['setup'] },
    { name: 'db', testDir: './tests/db', dependencies: ['setup'] },
    {
      name: 'calc',
      testDir: './tests/calc',
      testIgnore: /.*\.unit\.spec\.ts/,
      dependencies: ['setup']
    },
    {
      name: 'ui',
      testDir: './tests/ui',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], storageState: STORAGE_STATE_FILE }
    }
  ]
});
