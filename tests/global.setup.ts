import fs from 'node:fs';

import { expect, test as setup } from '@playwright/test';

import { GhostfolioClient } from '../src/api/ghostfolio-client';
import { AUTH_DIR, env, SESSION_FILE, STORAGE_STATE_FILE } from '../src/config/env';
import type { Session } from '../src/fixtures/test-fixtures';

/**
 * Runs once before every other project.
 *
 * Signs in a single shared user and stores the session, so the suite does not
 * hit Ghostfolio's sign-up / sign-in rate limits. On a fresh database the
 * first user created becomes ADMIN, which the calculation tests need in order
 * to set market prices.
 */
setup('sign in the shared test user', async ({ request, browser }) => {
  const anonymous = new GhostfolioClient(request);

  await expect
    .poll(async () => (await anonymous.healthRaw().catch(() => null))?.status(), {
      message: `Ghostfolio is not reachable at ${env.baseUrl}. Start it with "npm run app:up".`,
      timeout: 120_000,
      intervals: [2_000]
    })
    .toBe(200);

  const stored: Partial<Session> = fs.existsSync(SESSION_FILE)
    ? JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'))
    : {};
  let accessToken = env.accessToken ?? stored.accessToken;
  let jwt: string | undefined;

  if (accessToken) {
    const response = await anonymous.loginRaw(accessToken);
    // A stored token is stale after "npm run app:reset"; fall through to sign-up.
    jwt = response.ok() ? (await response.json()).authToken : undefined;
  }

  if (!jwt) {
    expect(env.accessToken, 'GF_ACCESS_TOKEN was rejected by Ghostfolio').toBeUndefined();
    const user = await anonymous.signUp();
    accessToken = user.accessToken;
    jwt = user.authToken;
    if (user.role !== 'ADMIN') {
      console.warn(
        'The test user is not ADMIN (the database already had users). Market-price tests will fail; run "npm run app:reset" or set GF_ACCESS_TOKEN to an admin token.'
      );
    }
  }

  const { id: userId } = await new GhostfolioClient(request, jwt).getUser();

  fs.mkdirSync(AUTH_DIR, { recursive: true });
  const session: Session = { accessToken: accessToken!, jwt: jwt!, userId };
  fs.writeFileSync(SESSION_FILE, JSON.stringify(session, null, 2));

  // The web app keeps its JWT in localStorage under "auth-token".
  const context = await browser.newContext({ baseURL: env.baseUrl });
  const page = await context.newPage();
  await page.goto('/en');
  await page.evaluate((token) => window.localStorage.setItem('auth-token', token), jwt!);
  await context.storageState({ path: STORAGE_STATE_FILE });
  await context.close();
});
