import { Pool, QueryResultRow, types } from 'pg';

import { env } from '../config/env';

// Prisma stores DateTime as "timestamp without time zone" in UTC. By default
// the driver would read it in the machine's local zone and shift every date.
const TIMESTAMP_WITHOUT_TIME_ZONE = 1114;
types.setTypeParser(TIMESTAMP_WITHOUT_TIME_ZONE, (value) => new Date(`${value.replace(' ', 'T')}Z`));

/**
 * Read-only access to the Ghostfolio PostgreSQL database.
 *
 * Tests never write through this client: data is created through the API or
 * the UI and only verified here, so a failure always points at the product.
 * Prisma creates case-sensitive table names, hence the double quotes in SQL.
 */
export class DbClient {
  private readonly pool = new Pool({ connectionString: env.dbUrl, max: 2 });

  public async query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    const { rows } = await this.pool.query<T>(sql, params);
    return rows;
  }

  public async one<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T> {
    const rows = await this.query<T>(sql, params);
    if (rows.length !== 1) {
      throw new Error(`Expected exactly 1 row, got ${rows.length} for: ${sql}`);
    }
    return rows[0];
  }

  public close() {
    return this.pool.end();
  }

  // --- Named queries used across specs --------------------------------------

  public activityById(id: string) {
    return this.query<{
      id: string;
      accountId: string | null;
      userId: string;
      type: string;
      quantity: number;
      unitPrice: number;
      fee: number;
      currency: string | null;
      date: Date;
      symbol: string;
      dataSource: string;
      profileCurrency: string;
    }>(
      `SELECT o."id", o."accountId", o."userId", o."type", o."quantity", o."unitPrice",
              o."fee", o."currency", o."date",
              sp."symbol", sp."dataSource", sp."currency" AS "profileCurrency"
         FROM "Order" o
         JOIN "SymbolProfile" sp ON sp."id" = o."symbolProfileId"
        WHERE o."id" = $1`,
      [id]
    );
  }

  /** Ledger-style totals for one account, computed purely in SQL. */
  public accountTradeTotals(accountId: string) {
    return this.one<{ bought: string; sold: string; fees: string; netQuantity: string; trades: string }>(
      `SELECT COALESCE(SUM(CASE WHEN "type" = 'BUY'  THEN "quantity" * "unitPrice" END), 0) AS "bought",
              COALESCE(SUM(CASE WHEN "type" = 'SELL' THEN "quantity" * "unitPrice" END), 0) AS "sold",
              COALESCE(SUM("fee"), 0) AS "fees",
              COALESCE(SUM(CASE "type" WHEN 'BUY' THEN "quantity" WHEN 'SELL' THEN -"quantity" ELSE 0 END), 0) AS "netQuantity",
              COUNT(*) AS "trades"
         FROM "Order"
        WHERE "accountId" = $1`,
      [accountId]
    );
  }

  public latestAccountBalance(accountId: string) {
    return this.query<{ value: number; date: Date }>(
      `SELECT "value", "date" FROM "AccountBalance"
        WHERE "accountId" = $1 ORDER BY "date" DESC LIMIT 1`,
      [accountId]
    );
  }
}
