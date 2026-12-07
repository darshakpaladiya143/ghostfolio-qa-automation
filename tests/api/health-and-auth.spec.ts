import { expect, test } from '../../src/fixtures/test-fixtures';

test.describe('Health and authentication API', () => {
  test('health endpoint reports the database and cache as up', async ({ anonymousApi }) => {
    const response = await anonymousApi.healthRaw();

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: 'OK' });
  });

  test('an unknown security token cannot sign in', async ({ anonymousApi }) => {
    const response = await anonymousApi.loginRaw('not-a-real-token');

    expect(response.status()).toBe(403);
  });

  test('the signed-in user profile is returned with a base currency', async ({ api, session }) => {
    const user = await api.getUser();

    expect(user.id).toBe(session.userId);
    expect(user.settings.baseCurrency).toMatch(/^[A-Z]{3}$/);
  });

  const protectedCalls = [
    { name: 'list activities', call: (api: any) => api.getActivitiesRaw() },
    { name: 'create account', call: (api: any) => api.createAccountRaw({ name: 'x', currency: 'USD', platformId: null }) },
    { name: 'portfolio performance', call: (api: any) => api.getPerformanceRaw() }
  ];

  for (const { name, call } of protectedCalls) {
    test(`"${name}" is rejected without a token`, async ({ anonymousApi }) => {
      const response = await call(anonymousApi);

      expect(response.status()).toBe(401);
    });
  }
});
