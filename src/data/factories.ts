import { randomUUID } from 'node:crypto';

import { CreateAccountDto, CreateActivityDto } from '../api/ghostfolio-client';

/** Base currency of a fresh Ghostfolio user; using it everywhere avoids FX effects. */
export const CURRENCY = 'USD';
/**
 * MANUAL assets have no external price feed, so tests control every price
 * and results are deterministic (no dependency on live market data).
 */
export const MANUAL = 'MANUAL';

/** ISO timestamp at UTC midnight, `days` days before today. */
export function daysAgo(days: number): string {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days)
  ).toISOString();
}

export const today = () => daysAgo(0);

/** Custom asset symbols must be UUIDs for the MANUAL data source. */
export const newSymbol = () => randomUUID();

export function accountData(overrides: Partial<CreateAccountDto> = {}): CreateAccountDto {
  return {
    balance: 0,
    currency: CURRENCY,
    name: `QA Account ${randomUUID().slice(0, 8)}`,
    platformId: null,
    ...overrides
  };
}

export function activityData(overrides: Partial<CreateActivityDto> = {}): CreateActivityDto {
  return {
    currency: CURRENCY,
    dataSource: MANUAL,
    date: daysAgo(30),
    fee: 0,
    quantity: 10,
    symbol: newSymbol(),
    type: 'BUY',
    unitPrice: 100,
    ...overrides
  };
}
