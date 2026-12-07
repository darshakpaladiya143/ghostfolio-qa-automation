import { daysAgo, newSymbol } from '../../src/data/factories';
import { expect, test } from '../../src/fixtures/test-fixtures';
import { ActivitiesPage } from '../../src/pages/activities.page';

test.describe('Activities', () => {
  test('trades booked through the API are listed with the right figures', async ({
    page,
    portfolio
  }) => {
    const account = await portfolio.account();
    const symbol = newSymbol();
    await portfolio.activity({
      accountId: account.id,
      symbol,
      type: 'BUY',
      quantity: 12,
      unitPrice: 150,
      fee: 4,
      date: daysAgo(20)
    });
    await portfolio.activity({
      accountId: account.id,
      symbol,
      type: 'SELL',
      quantity: 5,
      unitPrice: 170,
      fee: 4,
      date: daysAgo(5)
    });

    const activitiesPage = new ActivitiesPage(page);
    await activitiesPage.goto();

    const rows = activitiesPage.rowsForAccount(account.name);
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({ hasText: 'Buy' })).toContainText('150');
    await expect(rows.filter({ hasText: 'Sell' })).toContainText('170');
  });
});
