import { daysAgo, newSymbol, today } from '../../src/data/factories';
import { expect, test } from '../../src/fixtures/test-fixtures';

/**
 * Reconciliation: totals computed in SQL straight from the trade table must
 * agree with what the application reports for the same account.
 */
test.describe('Database: reconciliation and integrity', () => {
  test('SQL trade totals reconcile with the portfolio API', async ({ api, db, portfolio }) => {
    const account = await portfolio.account();
    const symbol = newSymbol();
    await portfolio.activity({ accountId: account.id, symbol, quantity: 10, unitPrice: 100, fee: 5, date: daysAgo(60) });
    await portfolio.activity({ accountId: account.id, symbol, quantity: 5, unitPrice: 110, fee: 5, date: daysAgo(30) });
    await portfolio.prices(symbol, [
      { date: daysAgo(60), marketPrice: 100 },
      { date: daysAgo(30), marketPrice: 110 },
      { date: today(), marketPrice: 125 }
    ]);

    const totals = await db.accountTradeTotals(account.id);
    expect(Number(totals.trades)).toBe(2);
    expect(Number(totals.bought)).toBeCloseTo(1550, 2);
    expect(Number(totals.fees)).toBeCloseTo(10, 2);

    await expect(async () => {
      const { performance } = await api.getPerformance(account.id);
      const { holdings } = await api.getHoldings(account.id);

      expect(performance.totalInvestment).toBeCloseTo(Number(totals.bought), 2);
      expect(holdings).toHaveLength(1);
      expect(holdings[0].quantity).toBeCloseTo(Number(totals.netQuantity), 6);
    }).toPass({ timeout: 30_000 });
  });

  test('the cash balance in the API matches the latest balance row', async ({ api, db, portfolio }) => {
    const account = await portfolio.account({ balance: 7_500.25 });

    const [row] = await db.latestAccountBalance(account.id);
    const fromApi = await api.getAccount(account.id);

    expect(row.value).toBe(7_500.25);
    expect(fromApi.balance).toBe(row.value);
  });

  test('the test user has no trades that break ledger rules', async ({ db, portfolio, session }) => {
    const account = await portfolio.account();
    await portfolio.activity({ accountId: account.id });

    const { broken } = await db.one<{ broken: string }>(
      `SELECT COUNT(*) AS "broken"
         FROM "Order" o
         LEFT JOIN "SymbolProfile" sp ON sp."id" = o."symbolProfileId"
         LEFT JOIN "Account" a ON a."id" = o."accountId" AND a."userId" = o."accountUserId"
        WHERE o."userId" = $1
          AND (   o."quantity" < 0
               OR o."unitPrice" < 0
               OR o."fee" < 0
               OR sp."id" IS NULL
               OR (o."accountId" IS NOT NULL AND a."id" IS NULL)
               OR (o."accountUserId" IS NOT NULL AND o."accountUserId" <> o."userId"))`,
      [session.userId]
    );

    expect(Number(broken)).toBe(0);
  });

  test('market prices are unique per asset and day', async ({ db, portfolio }) => {
    const account = await portfolio.account();
    const symbol = newSymbol();
    await portfolio.activity({ accountId: account.id, symbol });
    // Posting the same day twice must update the price, not duplicate it.
    await portfolio.prices(symbol, [{ date: today(), marketPrice: 101 }]);
    await portfolio.prices(symbol, [{ date: today(), marketPrice: 102 }]);

    const rows = await db.query<{ marketPrice: number }>(
      'SELECT "marketPrice" FROM "MarketData" WHERE "symbol" = $1 AND "date" = $2',
      [symbol, today()]
    );

    expect(rows).toEqual([{ marketPrice: 102 }]);
  });
});
