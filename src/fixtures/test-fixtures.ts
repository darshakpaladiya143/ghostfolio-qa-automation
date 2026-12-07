import fs from 'node:fs';

import { test as base } from '@playwright/test';

import {
  Activity,
  CreateAccountDto,
  CreateActivityDto,
  GhostfolioClient,
  MarketDataPoint
} from '../api/ghostfolio-client';
import { SESSION_FILE } from '../config/env';
import { accountData, activityData, MANUAL } from '../data/factories';
import { DbClient } from '../db/db-client';

export interface Session {
  accessToken: string;
  jwt: string;
  userId: string;
}

export function readSession(): Session {
  if (!fs.existsSync(SESSION_FILE)) {
    throw new Error('No session found. Run the "setup" project first (npx playwright test).');
  }
  return JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8')) as Session;
}

/**
 * Creates test data through the API and removes it afterwards, so every test
 * owns an isolated account and can run in parallel with the others.
 */
export class PortfolioBuilder {
  private readonly accountIds: string[] = [];
  private readonly activityIds: string[] = [];
  private readonly namedSymbols = new Set<string>();

  public constructor(private readonly api: GhostfolioClient) {}

  public async account(overrides: Partial<CreateAccountDto> = {}) {
    const account = await this.api.createAccount(accountData(overrides));
    this.accountIds.push(account.id);
    return account;
  }

  public async activity(overrides: Partial<CreateActivityDto> = {}): Promise<Activity> {
    const data = activityData(overrides);
    const activity = await this.api.createActivity(data);
    this.activityIds.push(activity.id);

    // A MANUAL asset created by its first BUY has no name, and Ghostfolio then
    // rejects any SELL for it (see docs/defect-log.md, GF-001). Naming the
    // asset, as the web client does, avoids that.
    if (data.dataSource === MANUAL && !this.namedSymbols.has(data.symbol)) {
      await this.api.setAssetProfileName(MANUAL, data.symbol, `QA Asset ${data.symbol.slice(0, 8)}`);
      this.namedSymbols.add(data.symbol);
    }

    return activity;
  }

  /** Sets prices for a MANUAL asset. The asset must already have an activity. */
  public prices(symbol: string, marketData: MarketDataPoint[]) {
    return this.api.setMarketData(MANUAL, symbol, marketData);
  }

  /** Registers records created outside the builder (e.g. through the UI) for cleanup. */
  public track({ accountId, activityId }: { accountId?: string; activityId?: string }) {
    if (accountId) this.accountIds.push(accountId);
    if (activityId) this.activityIds.push(activityId);
  }

  public async cleanup() {
    for (const id of this.activityIds) await this.api.deleteActivityRaw(id);
    for (const id of this.accountIds) await this.api.deleteAccountRaw(id);
  }
}

interface Fixtures {
  session: Session;
  /** API client signed in as the shared test user. */
  api: GhostfolioClient;
  /** API client without credentials, for authorisation tests. */
  anonymousApi: GhostfolioClient;
  portfolio: PortfolioBuilder;
}

interface WorkerFixtures {
  db: DbClient;
}

export const test = base.extend<Fixtures, WorkerFixtures>({
  session: async ({}, use) => {
    await use(readSession());
  },
  api: async ({ request, session }, use) => {
    await use(new GhostfolioClient(request, session.jwt));
  },
  anonymousApi: async ({ request }, use) => {
    await use(new GhostfolioClient(request));
  },
  // In demo mode ("npm run demo") keep the final screen visible for a moment,
  // so viewers can see the result before the next test starts.
  page: async ({ page }, use) => {
    await use(page);
    if (process.env.DEMO_MODE && !page.isClosed()) {
      await page.waitForTimeout(Number(process.env.DEMO_HOLD_MS ?? 2500));
    }
  },
  portfolio: async ({ api }, use) => {
    const builder = new PortfolioBuilder(api);
    await use(builder);
    await builder.cleanup();
  },
  db: [
    async ({}, use) => {
      const db = new DbClient();
      await use(db);
      await db.close();
    },
    { scope: 'worker' }
  ]
});

export { expect } from '@playwright/test';
