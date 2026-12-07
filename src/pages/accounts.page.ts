import { expect, Locator, Page } from '@playwright/test';

/** The accounts list can take well over 10 s to load while the full suite runs in parallel. */
const LOAD_TIMEOUT = 30_000;

export class AccountsPage {
  public readonly table: Locator;
  public readonly loadingIndicator: Locator;
  public readonly addButton: Locator;
  public readonly dialog: Locator;
  public readonly nameInput: Locator;
  public readonly cashBalanceInput: Locator;
  public readonly saveButton: Locator;

  public constructor(private readonly page: Page) {
    this.table = page.locator('gf-accounts-table');
    this.loadingIndicator = page.getByRole('progressbar', { name: 'loading' });
    this.addButton = page.locator('gf-fab a');
    this.dialog = page.getByRole('dialog');
    this.nameInput = this.dialog.getByLabel('Name');
    this.cashBalanceInput = this.dialog.getByLabel('Cash Balance');
    this.saveButton = this.dialog.getByRole('button', { name: 'Save' });
  }

  /**
   * Opens the page and waits until the account list has loaded. Waiting for the
   * API response first means the loading bar has already been rendered, so its
   * disappearance really marks the end of loading.
   */
  public async goto() {
    const accountsLoaded = this.page.waitForResponse(
      (response) => new URL(response.url()).pathname === '/api/v1/accounts' && response.ok(),
      { timeout: LOAD_TIMEOUT }
    );
    await this.page.goto('/en/accounts');
    await accountsLoaded;
    await expect(this.loadingIndicator).toHaveCount(0, { timeout: LOAD_TIMEOUT });
  }

  public row(accountName: string): Locator {
    return this.table.locator('tr', { hasText: accountName });
  }

  /** Currency is pre-filled with the user's base currency, so it is left as is. */
  public async createAccount({ name, cashBalance }: { name: string; cashBalance: number }) {
    await this.addButton.click();
    await this.nameInput.fill(name);
    await this.cashBalanceInput.fill(String(cashBalance));
    await this.saveButton.click();
    await this.dialog.waitFor({ state: 'hidden' });
  }
}
