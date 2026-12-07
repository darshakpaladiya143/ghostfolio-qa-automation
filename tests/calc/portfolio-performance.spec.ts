import { calculatePortfolio, calculatePosition, Trade } from '../../src/calc/portfolio-calculator';
import { daysAgo, newSymbol, today } from '../../src/data/factories';
import { expect, test } from '../../src/fixtures/test-fixtures';

/**
 * Calculation testing: book trades and prices through the API, then compare
 * what Ghostfolio reports with figures recomputed independently by the oracle
 * (src/calc/portfolio-calculator.ts).
 *
 * Prices use the MANUAL data source so nothing depends on live markets, and
 * each scenario runs in its own account so results are isolated.
 */

interface Scenario {
  name: string;
  trades: Trade[];
  marketPrice: number;
  /** The percentage is only asserted where the simple return applies (no sells, one buy). */
  checkPercent?: boolean;
}

const scenarios: Scenario[] = [
  {
    name: 'single buy, price up',
    trades: [{ type: 'BUY', quantity: 10, unitPrice: 100, fee: 5, date: daysAgo(90) }],
    marketPrice: 120,
    checkPercent: true
  },
  {
    name: 'single buy, price down',
    trades: [{ type: 'BUY', quantity: 20, unitPrice: 50, fee: 2.5, date: daysAgo(90) }],
    marketPrice: 40,
    checkPercent: true
  },
  {
    name: 'two buys at different prices',
    trades: [
      { type: 'BUY', quantity: 10, unitPrice: 100, fee: 1, date: daysAgo(90) },
      { type: 'BUY', quantity: 10, unitPrice: 120, fee: 1, date: daysAgo(60) }
    ],
    marketPrice: 130
  },
  {
    name: 'buys followed by a partial sell',
    trades: [
      { type: 'BUY', quantity: 10, unitPrice: 100, fee: 1, date: daysAgo(90) },
      { type: 'BUY', quantity: 10, unitPrice: 120, fee: 1, date: daysAgo(60) },
      { type: 'SELL', quantity: 5, unitPrice: 130, fee: 1, date: daysAgo(30) }
    ],
    marketPrice: 140
  },
  {
    name: 'fractional units and prices',
    trades: [{ type: 'BUY', quantity: 0.375, unitPrice: 1333.33, fee: 0.99, date: daysAgo(45) }],
    marketPrice: 1401.07,
    checkPercent: true
  }
];

test.describe('Calculation: holdings and performance vs independent oracle', () => {
  for (const scenario of scenarios) {
    test(scenario.name, async ({ api, portfolio }) => {
      const expected = calculatePosition(scenario.trades, scenario.marketPrice);
      const account = await portfolio.account();
      const symbol = newSymbol();

      for (const trade of scenario.trades) {
        await portfolio.activity({ accountId: account.id, symbol, ...trade });
      }
      await portfolio.prices(symbol, [
        ...scenario.trades.map(({ date, unitPrice }) => ({ date, marketPrice: unitPrice })),
        { date: today(), marketPrice: scenario.marketPrice }
      ]);

      // The portfolio snapshot is recalculated asynchronously, so retry until it settles.
      await expect(async () => {
        const { holdings } = await api.getHoldings(account.id);
        expect(holdings).toHaveLength(1);
        const [holding] = holdings;
        expect(holding.quantity, 'quantity held').toBeCloseTo(expected.quantity, 6);
        expect(holding.marketPrice, 'market price').toBeCloseTo(scenario.marketPrice, 2);
        expect(holding.investment, 'holding cost basis').toBeCloseTo(expected.investment, 2);
        expect(holding.valueInBaseCurrency, 'holding market value').toBeCloseTo(expected.value, 2);

        const { performance } = await api.getPerformance(account.id);
        expect(performance.totalInvestment, 'total investment').toBeCloseTo(expected.investment, 2);
        expect(performance.currentValueInBaseCurrency, 'current value').toBeCloseTo(expected.value, 2);
        expect(performance.netPerformance, 'net profit and loss').toBeCloseTo(expected.netPerformance, 2);
        if (scenario.checkPercent) {
          expect(performance.netPerformancePercentage, 'net return').toBeCloseTo(
            expected.netPerformancePercent,
            4
          );
        }
      }).toPass({ timeout: 45_000 });
    });
  }

  test('portfolio totals equal the sum of two independent positions', async ({ api, portfolio }) => {
    const account = await portfolio.account();
    const positions = [
      { symbol: newSymbol(), trades: scenarios[0].trades, marketPrice: scenarios[0].marketPrice },
      { symbol: newSymbol(), trades: scenarios[1].trades, marketPrice: scenarios[1].marketPrice }
    ];

    for (const { symbol, trades, marketPrice } of positions) {
      for (const trade of trades) {
        await portfolio.activity({ accountId: account.id, symbol, ...trade });
      }
      await portfolio.prices(symbol, [
        ...trades.map(({ date, unitPrice }) => ({ date, marketPrice: unitPrice })),
        { date: today(), marketPrice }
      ]);
    }
    const expected = calculatePortfolio(
      positions.map(({ trades, marketPrice }) => calculatePosition(trades, marketPrice))
    );

    await expect(async () => {
      const { holdings } = await api.getHoldings(account.id);
      const { performance } = await api.getPerformance(account.id);

      expect(holdings).toHaveLength(2);
      expect(performance.totalInvestment).toBeCloseTo(expected.investment, 2);
      expect(performance.currentValueInBaseCurrency).toBeCloseTo(expected.value, 2);
      expect(performance.netPerformance).toBeCloseTo(expected.netPerformance, 2);
    }).toPass({ timeout: 45_000 });
  });

  test('cash balance is added to net worth but not to investment value', async ({ api, portfolio }) => {
    const account = await portfolio.account({ balance: 500 });
    const symbol = newSymbol();
    const trades = scenarios[0].trades;
    const expected = calculatePosition(trades, 120);
    for (const trade of trades) {
      await portfolio.activity({ accountId: account.id, symbol, ...trade });
    }
    await portfolio.prices(symbol, [
      { date: trades[0].date, marketPrice: 100 },
      { date: today(), marketPrice: 120 }
    ]);

    await expect(async () => {
      const { performance } = await api.getPerformance(account.id);

      expect(performance.currentValueInBaseCurrency).toBeCloseTo(expected.value, 2);
      expect(performance.currentNetWorth).toBeCloseTo(expected.value + 500, 2);
    }).toPass({ timeout: 45_000 });
  });
});
