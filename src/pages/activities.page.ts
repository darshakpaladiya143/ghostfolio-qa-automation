import { Locator, Page } from '@playwright/test';

export class ActivitiesPage {
  public readonly table: Locator;

  public constructor(private readonly page: Page) {
    this.table = page.locator('gf-activities-table');
  }

  public async goto() {
    await this.page.goto('/en/portfolio/activities');
  }

  /** Rows are located by account name, which is unique per test. */
  public rowsForAccount(accountName: string): Locator {
    return this.table.locator('tr', { hasText: accountName });
  }
}
