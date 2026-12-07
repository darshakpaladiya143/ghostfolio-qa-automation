import { randomUUID } from 'node:crypto';

import { expect, test } from '../../src/fixtures/test-fixtures';
import { AccountsPage } from '../../src/pages/accounts.page';

test.describe('Accounts', () => {
  test('an account created in the UI is listed and stored in the database', async ({
    page,
    api,
    db,
    portfolio,
    session
  }) => {
    const accountsPage = new AccountsPage(page);
    const name = `UI Account ${randomUUID().slice(0, 8)}`;

    await accountsPage.goto();
    await accountsPage.createAccount({ name, cashBalance: 2500 });

    // UI
    await expect(accountsPage.row(name)).toBeVisible();
    await expect(accountsPage.row(name)).toContainText('2,500');

    // API
    const { accounts } = await api.getAccounts();
    const created = accounts.find((account) => account.name === name);
    expect(created, 'account returned by the API').toBeDefined();
    portfolio.track({ accountId: created!.id });
    expect(created!.balance).toBe(2500);

    // Database
    const rows = await db.query<{ currency: string; userId: string }>(
      'SELECT "currency", "userId" FROM "Account" WHERE "id" = $1',
      [created!.id]
    );
    expect(rows).toEqual([{ currency: 'USD', userId: session.userId }]);
    const [balance] = await db.latestAccountBalance(created!.id);
    expect(balance.value).toBe(2500);
  });

  test('an account created through the API appears in the accounts table', async ({
    page,
    portfolio
  }) => {
    const account = await portfolio.account({ balance: 1234 });
    const accountsPage = new AccountsPage(page);

    await accountsPage.goto();

    await expect(accountsPage.row(account.name)).toBeVisible();
    await expect(accountsPage.row(account.name)).toContainText('1,234');
  });
});
