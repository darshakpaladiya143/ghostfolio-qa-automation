import { accountData } from '../../src/data/factories';
import { expect, test } from '../../src/fixtures/test-fixtures';

test.describe('Accounts API', () => {
  test('an account can be created, read back and deleted', async ({ api }) => {
    const payload = accountData({ balance: 10_000.5 });

    const createResponse = await api.createAccountRaw(payload);
    expect(createResponse.status()).toBe(201);
    const created = await createResponse.json();
    expect(created).toMatchObject({ name: payload.name, currency: 'USD' });

    const account = await api.getAccount(created.id);
    expect(account).toMatchObject({ id: created.id, name: payload.name, balance: 10_000.5 });

    expect((await api.deleteAccountRaw(created.id)).ok()).toBeTruthy();
    const { accounts } = await api.getAccounts();
    expect(accounts.map(({ id }) => id)).not.toContain(created.id);
  });

  test('an account without a name is rejected', async ({ api }) => {
    const response = await api.createAccountRaw({ currency: 'USD', platformId: null });

    expect(response.status()).toBe(400);
  });

  test('an account with an invalid currency is rejected', async ({ api }) => {
    const response = await api.createAccountRaw(accountData({ currency: 'US' }));

    expect(response.status()).toBe(400);
  });

  test('an account that still holds activities cannot be deleted', async ({ api, portfolio }) => {
    const account = await portfolio.account();
    await portfolio.activity({ accountId: account.id });

    const response = await api.deleteAccountRaw(account.id);

    expect(response.ok()).toBeFalsy();
    const { accounts } = await api.getAccounts();
    expect(accounts.map(({ id }) => id)).toContain(account.id);
  });
});
