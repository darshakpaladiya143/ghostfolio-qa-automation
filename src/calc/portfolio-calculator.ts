import Decimal from 'decimal.js';

/**
 * Independent re-implementation of the position maths, used as the test
 * oracle. It deliberately shares no code with Ghostfolio: the expected values
 * in the calculation tests come from here, the actual values from the app.
 *
 * Method: average cost.
 *   BUY   investment += quantity * unitPrice
 *   SELL  investment -= quantity * averageCost; realised gain += quantity * (unitPrice - averageCost)
 *   value            = quantity held * market price
 *   gross P&L        = (value - investment) + realised gain
 *   net P&L          = gross P&L - fees
 */

export interface Trade {
  type: 'BUY' | 'SELL';
  quantity: number;
  unitPrice: number;
  fee: number;
  /** ISO date; trades are processed in chronological order. */
  date: string;
}

export interface PositionResult {
  quantity: number;
  averageCost: number;
  investment: number;
  value: number;
  realisedGain: number;
  unrealisedGain: number;
  grossPerformance: number;
  fees: number;
  netPerformance: number;
  /** Net P&L over capital invested. Only meaningful without partial sells. */
  netPerformancePercent: number;
}

export function calculatePosition(trades: Trade[], marketPrice: number): PositionResult {
  let quantity = new Decimal(0);
  let investment = new Decimal(0);
  let realisedGain = new Decimal(0);
  let fees = new Decimal(0);
  let totalBought = new Decimal(0);

  const ordered = [...trades].sort((a, b) => a.date.localeCompare(b.date));

  for (const trade of ordered) {
    const tradeQuantity = new Decimal(trade.quantity);
    const price = new Decimal(trade.unitPrice);
    fees = fees.plus(trade.fee);

    if (trade.type === 'BUY') {
      quantity = quantity.plus(tradeQuantity);
      investment = investment.plus(tradeQuantity.times(price));
      totalBought = totalBought.plus(tradeQuantity.times(price));
    } else {
      if (tradeQuantity.greaterThan(quantity)) {
        throw new Error(
          `Cannot sell ${tradeQuantity.toString()} units on ${trade.date}: only ${quantity.toString()} held`
        );
      }
      const averageCost = investment.div(quantity);
      realisedGain = realisedGain.plus(tradeQuantity.times(price.minus(averageCost)));
      investment = investment.minus(tradeQuantity.times(averageCost));
      quantity = quantity.minus(tradeQuantity);
    }
  }

  const value = quantity.times(marketPrice);
  const unrealisedGain = value.minus(investment);
  const grossPerformance = unrealisedGain.plus(realisedGain);
  const netPerformance = grossPerformance.minus(fees);

  return {
    quantity: quantity.toNumber(),
    averageCost: quantity.isZero() ? 0 : investment.div(quantity).toNumber(),
    investment: investment.toNumber(),
    value: value.toNumber(),
    realisedGain: realisedGain.toNumber(),
    unrealisedGain: unrealisedGain.toNumber(),
    grossPerformance: grossPerformance.toNumber(),
    fees: fees.toNumber(),
    netPerformance: netPerformance.toNumber(),
    netPerformancePercent: totalBought.isZero() ? 0 : netPerformance.div(totalBought).toNumber()
  };
}

/** Sums positions into portfolio totals. */
export function calculatePortfolio(positions: PositionResult[]) {
  const sum = (pick: (position: PositionResult) => number) =>
    positions.reduce((total, position) => total.plus(pick(position)), new Decimal(0)).toNumber();

  return {
    investment: sum((position) => position.investment),
    value: sum((position) => position.value),
    fees: sum((position) => position.fees),
    netPerformance: sum((position) => position.netPerformance)
  };
}
