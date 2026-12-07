import { CreateActivityDto } from '../../src/api/ghostfolio-client';
import { activityData, daysAgo } from '../../src/data/factories';
import { expect, test } from '../../src/fixtures/test-fixtures';

test.describe('Activities API', () => {
  test('a BUY activity can be created, read back and deleted', async ({ api, portfolio }) => {
    const account = await portfolio.account();
    const payload = activityData({
      accountId: account.id,
      quantity: 7.5,
      unitPrice: 212.4,
      fee: 1.99,
      date: daysAgo(10)
    });

    const createResponse = await api.createActivityRaw(payload);
    expect(createResponse.status()).toBe(201);
    const created = await createResponse.json();
    portfolio.track({ activityId: created.id });

    expect(created).toMatchObject({
      accountId: account.id,
      type: 'BUY',
      quantity: 7.5,
      unitPrice: 212.4,
      fee: 1.99
    });
    expect(new Date(created.date).toISOString()).toBe(payload.date);

    const readResponse = await api.getActivityRaw(created.id);
    expect(readResponse.status()).toBe(200);
    expect(await readResponse.json()).toMatchObject({ id: created.id, quantity: 7.5 });

    expect((await api.deleteActivityRaw(created.id)).ok()).toBeTruthy();
    expect((await api.getActivityRaw(created.id)).status()).toBe(404);
  });

  test('the activity list can be filtered by account', async ({ api, portfolio }) => {
    const first = await portfolio.account();
    const second = await portfolio.account();
    await portfolio.activity({ accountId: first.id });
    await portfolio.activity({ accountId: first.id, type: 'BUY', quantity: 3 });
    await portfolio.activity({ accountId: second.id });

    const { activities, count } = await api.getActivities({ accounts: first.id });

    expect(count).toBe(2);
    expect(activities.every((activity) => activity.accountId === first.id)).toBeTruthy();
  });

  const invalidPayloads: { name: string; change: Partial<Record<keyof CreateActivityDto, unknown>> }[] = [
    { name: 'negative quantity', change: { quantity: -1 } },
    { name: 'negative unit price', change: { unitPrice: -0.01 } },
    { name: 'negative fee', change: { fee: -5 } },
    { name: 'quantity sent as text', change: { quantity: 'ten' } },
    { name: 'unknown activity type', change: { type: 'SHORT' } },
    { name: 'invalid currency code', change: { currency: 'DOLLARS' } },
    { name: 'malformed date', change: { date: '31/12/2024' } },
    { name: 'date before 1970', change: { date: '1965-01-01T00:00:00.000Z' } },
    { name: 'missing symbol', change: { symbol: '' } },
    { name: 'unknown data source', change: { dataSource: 'BLOOMBERG' } }
  ];

  for (const { name, change } of invalidPayloads) {
    test(`validation rejects ${name}`, async ({ api, db, session }) => {
      const payload = { ...activityData(), ...change };

      const response = await api.createActivityRaw(payload as Partial<CreateActivityDto>);

      expect(response.status()).toBe(400);
      // A rejected request must not leave a partial record behind.
      if (typeof payload.symbol === 'string' && payload.symbol) {
        const rows = await db.query(
          `SELECT o."id" FROM "Order" o JOIN "SymbolProfile" sp ON sp."id" = o."symbolProfileId"
            WHERE sp."symbol" = $1 AND o."userId" = $2`,
          [payload.symbol, session.userId]
        );
        expect(rows).toHaveLength(0);
      }
    });
  }

  test('a custom asset bought through the API can then be sold', async ({ api, portfolio }) => {
    test.fail(
      true,
      'GF-001: the first BUY creates the asset without a name, and SELL validation then answers 400 "cannot be resolved by the data source". Remove this marker once fixed upstream.'
    );
    const account = await portfolio.account();
    // Created with the raw client on purpose: the builder would name the asset.
    const buy = await api.createActivity(activityData({ accountId: account.id }));
    portfolio.track({ activityId: buy.id });

    const response = await api.createActivityRaw(
      activityData({
        accountId: account.id,
        symbol: buy.SymbolProfile?.symbol ?? buy.assetProfile?.symbol,
        type: 'SELL',
        quantity: 1,
        date: daysAgo(1)
      })
    );
    if (response.ok()) portfolio.track({ activityId: (await response.json()).id });

    expect(response.status()).toBe(201);
  });

  test('deleting an activity that does not exist returns 404', async ({ api }) => {
    const response = await api.deleteActivityRaw('00000000-0000-0000-0000-000000000000');

    expect(response.status()).toBe(404);
  });
});
