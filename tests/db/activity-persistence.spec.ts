import { daysAgo, MANUAL, newSymbol } from '../../src/data/factories';
import { expect, test } from '../../src/fixtures/test-fixtures';

test.describe('Database: activity persistence', () => {
  test('every field of an API-created trade is stored as sent', async ({ db, portfolio, session }) => {
    const account = await portfolio.account();
    const symbol = newSymbol();
    const date = daysAgo(45);

    const activity = await portfolio.activity({
      accountId: account.id,
      symbol,
      type: 'BUY',
      quantity: 0.123456,
      unitPrice: 98765.43,
      fee: 12.34,
      date
    });

    const rows = await db.activityById(activity.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      accountId: account.id,
      userId: session.userId,
      type: 'BUY',
      quantity: 0.123456,
      unitPrice: 98765.43,
      fee: 12.34,
      symbol,
      dataSource: MANUAL,
      profileCurrency: 'USD'
    });
    expect(rows[0].date.toISOString()).toBe(date);
  });

  test('the API returns exactly what the database holds', async ({ api, db, portfolio }) => {
    const account = await portfolio.account();
    const symbol = newSymbol();
    await portfolio.activity({ accountId: account.id, symbol, quantity: 4, unitPrice: 25, fee: 1 });
    await portfolio.activity({ accountId: account.id, symbol, quantity: 6, unitPrice: 30, fee: 1.5 });

    const { activities } = await api.getActivities({ accounts: account.id });
    const rows = await db.query<{ id: string; quantity: number; unitPrice: number; fee: number }>(
      'SELECT "id", "quantity", "unitPrice", "fee" FROM "Order" WHERE "accountId" = $1',
      [account.id]
    );

    const byId = <T extends { id: string }>(a: T, b: T) => a.id.localeCompare(b.id);
    expect(
      activities.map(({ id, quantity, unitPrice, fee }) => ({ id, quantity, unitPrice, fee })).sort(byId)
    ).toEqual(rows.sort(byId));
  });

  test('deleting a trade removes its row', async ({ api, db, portfolio }) => {
    const account = await portfolio.account();
    const activity = await portfolio.activity({ accountId: account.id });
    expect(await db.activityById(activity.id)).toHaveLength(1);

    expect((await api.deleteActivityRaw(activity.id)).ok()).toBeTruthy();

    expect(await db.activityById(activity.id)).toHaveLength(0);
  });

  test('two trades in the same asset share one asset profile', async ({ db, portfolio }) => {
    const account = await portfolio.account();
    const symbol = newSymbol();
    await portfolio.activity({ accountId: account.id, symbol });
    await portfolio.activity({ accountId: account.id, symbol, type: 'SELL', quantity: 1, date: daysAgo(1) });

    const { profiles } = await db.one<{ profiles: string }>(
      'SELECT COUNT(*) AS "profiles" FROM "SymbolProfile" WHERE "symbol" = $1 AND "dataSource" = $2::"DataSource"',
      [symbol, MANUAL]
    );
    const { orders } = await db.one<{ orders: string }>(
      'SELECT COUNT(DISTINCT "symbolProfileId") AS "orders" FROM "Order" WHERE "accountId" = $1',
      [account.id]
    );

    expect(Number(profiles)).toBe(1);
    expect(Number(orders)).toBe(1);
  });
});
