import { expect, test } from '@playwright/test';

import { calculatePortfolio, calculatePosition, Trade } from '../../src/calc/portfolio-calculator';

/**
 * The oracle itself must be trustworthy, so it is checked here against
 * hand-worked figures. These tests need no running application.
 */
const buy = (quantity: number, unitPrice: number, fee = 0, date = '2024-01-01'): Trade => ({
  type: 'BUY',
  quantity,
  unitPrice,
  fee,
  date
});
const sell = (quantity: number, unitPrice: number, fee = 0, date = '2024-06-01'): Trade => ({
  type: 'SELL',
  quantity,
  unitPrice,
  fee,
  date
});

test.describe('Oracle: position calculator', () => {
  test('single buy with a gain', () => {
    // 10 x 100 = 1,000 invested; worth 10 x 120 = 1,200; gain 200 less 5 fee = 195 (19.5 %)
    expect(calculatePosition([buy(10, 100, 5)], 120)).toMatchObject({
      quantity: 10,
      investment: 1000,
      value: 1200,
      grossPerformance: 200,
      fees: 5,
      netPerformance: 195,
      netPerformancePercent: 0.195
    });
  });

  test('single buy with a loss', () => {
    expect(calculatePosition([buy(20, 50, 2.5)], 40)).toMatchObject({
      investment: 1000,
      value: 800,
      grossPerformance: -200,
      netPerformance: -202.5
    });
  });

  test('two buys average the cost', () => {
    // (10 x 100 + 10 x 120) / 20 = 110 average cost
    const result = calculatePosition([buy(10, 100, 1, '2024-01-01'), buy(10, 120, 1, '2024-02-01')], 130);

    expect(result).toMatchObject({ quantity: 20, averageCost: 110, investment: 2200, value: 2600, netPerformance: 398 });
  });

  test('a partial sell realises a gain at average cost', () => {
    // After buys: 20 units at 110. Sell 5 at 130: realised 5 x 20 = 100, investment 2,200 - 550 = 1,650.
    // 15 units at 140 = 2,100; unrealised 450; gross 550; fees 3; net 547.
    const result = calculatePosition(
      [buy(10, 100, 1, '2024-01-01'), buy(10, 120, 1, '2024-02-01'), sell(5, 130, 1, '2024-03-01')],
      140
    );

    expect(result).toMatchObject({
      quantity: 15,
      averageCost: 110,
      investment: 1650,
      value: 2100,
      realisedGain: 100,
      unrealisedGain: 450,
      grossPerformance: 550,
      netPerformance: 547
    });
  });

  test('selling the whole position leaves only realised profit', () => {
    const result = calculatePosition([buy(8, 25, 0), sell(8, 30, 0)], 999);

    expect(result).toMatchObject({ quantity: 0, investment: 0, value: 0, realisedGain: 40, netPerformance: 40 });
  });

  test('decimal arithmetic has no floating-point drift', () => {
    // 0.1 + 0.2 style inputs: 3 x 0.1 units at 0.2 must be exactly 0.06 invested.
    const result = calculatePosition([buy(0.1, 0.2), buy(0.1, 0.2), buy(0.1, 0.2)], 0.2);

    expect(result.investment).toBe(0.06);
    expect(result.quantity).toBe(0.3);
    expect(result.netPerformance).toBe(0);
  });

  test('trades are processed by date, not by input order', () => {
    const inOrder = calculatePosition([buy(10, 100, 0, '2024-01-01'), sell(4, 150, 0, '2024-02-01')], 160);
    const shuffled = calculatePosition([sell(4, 150, 0, '2024-02-01'), buy(10, 100, 0, '2024-01-01')], 160);

    expect(shuffled).toEqual(inOrder);
  });

  test('selling more than is held is an error', () => {
    expect(() => calculatePosition([buy(1, 10), sell(2, 10)], 10)).toThrow(/only 1 held/);
  });

  test('portfolio totals are the sum of the positions', () => {
    const totals = calculatePortfolio([
      calculatePosition([buy(10, 100, 5)], 120),
      calculatePosition([buy(20, 50, 2.5)], 40)
    ]);

    expect(totals).toEqual({ investment: 2000, value: 2000, fees: 7.5, netPerformance: -7.5 });
  });
});
