import { APIRequestContext, APIResponse, expect } from '@playwright/test';

export type ActivityType = 'BUY' | 'SELL' | 'DIVIDEND' | 'FEE' | 'INTEREST' | 'LIABILITY';

export interface CreateActivityDto {
  accountId?: string;
  comment?: string | null;
  currency: string;
  dataSource?: string;
  date: string;
  fee: number;
  quantity: number;
  symbol: string;
  type: ActivityType;
  unitPrice: number;
}

export interface CreateAccountDto {
  balance?: number;
  comment?: string | null;
  currency: string;
  name: string;
  platformId: string | null;
}

export interface MarketDataPoint {
  date: string;
  marketPrice: number;
}

export interface Activity {
  id: string;
  accountId: string | null;
  currency: string | null;
  date: string;
  fee: number;
  quantity: number;
  type: ActivityType;
  unitPrice: number;
  comment: string | null;
  assetProfile?: { symbol: string; dataSource: string; currency: string; name: string | null };
  SymbolProfile?: { symbol: string; dataSource: string; currency: string; name: string | null };
}

export interface Holding {
  assetProfile: { symbol: string; dataSource: string; currency: string };
  investment: number;
  marketPrice: number;
  netPerformance: number;
  quantity: number;
  valueInBaseCurrency?: number;
}

export interface PortfolioPerformance {
  currentNetWorth?: number;
  currentValueInBaseCurrency: number;
  netPerformance: number;
  netPerformancePercentage: number;
  totalInvestment: number;
}

/**
 * Thin, typed wrapper around the Ghostfolio REST API.
 *
 * Methods ending in `Raw` return the untouched response so negative tests can
 * assert on status codes; the others assert success and return parsed JSON.
 */
export class GhostfolioClient {
  public constructor(
    private readonly request: APIRequestContext,
    private readonly jwt?: string
  ) {}

  private get headers(): Record<string, string> {
    return this.jwt ? { Authorization: `Bearer ${this.jwt}` } : {};
  }

  private async json<T>(response: APIResponse): Promise<T> {
    expect(
      response.ok(),
      `${response.url()} -> ${response.status()} ${await response.text().catch(() => '')}`
    ).toBeTruthy();
    return (await response.json()) as T;
  }

  // --- Health and authentication -------------------------------------------

  public healthRaw() {
    return this.request.get('/api/v1/health');
  }

  public signUpRaw() {
    return this.request.post('/api/v1/user', { data: {} });
  }

  public async signUp() {
    return this.json<{ accessToken: string; authToken: string; role: string }>(
      await this.signUpRaw()
    );
  }

  public loginRaw(accessToken: string) {
    return this.request.post('/api/v1/auth/anonymous', { data: { accessToken } });
  }

  public async login(accessToken: string) {
    return this.json<{ authToken: string }>(await this.loginRaw(accessToken));
  }

  public async getUser() {
    return this.json<{ id: string; settings: { baseCurrency: string } }>(
      await this.request.get('/api/v1/user', { headers: this.headers })
    );
  }

  // --- Accounts -------------------------------------------------------------

  public createAccountRaw(data: Partial<CreateAccountDto>) {
    return this.request.post('/api/v1/accounts', { data, headers: this.headers });
  }

  public async createAccount(data: CreateAccountDto) {
    return this.json<{ id: string; name: string; currency: string; balance: number }>(
      await this.createAccountRaw(data)
    );
  }

  public getAccountRaw(id: string) {
    return this.request.get(`/api/v1/accounts/${id}`, { headers: this.headers });
  }

  public async getAccount(id: string) {
    return this.json<{ id: string; name: string; currency: string; balance: number }>(
      await this.getAccountRaw(id)
    );
  }

  public async getAccounts() {
    return this.json<{ accounts: { id: string; name: string; balance: number }[] }>(
      await this.request.get('/api/v1/accounts', { headers: this.headers })
    );
  }

  public deleteAccountRaw(id: string) {
    return this.request.delete(`/api/v1/accounts/${id}`, { headers: this.headers });
  }

  // --- Activities (trades) --------------------------------------------------

  public createActivityRaw(data: Partial<CreateActivityDto>) {
    return this.request.post('/api/v1/activities', { data, headers: this.headers });
  }

  public async createActivity(data: CreateActivityDto) {
    return this.json<Activity>(await this.createActivityRaw(data));
  }

  public getActivitiesRaw(params: Record<string, string> = {}) {
    return this.request.get('/api/v1/activities', { params, headers: this.headers });
  }

  public async getActivities(params: Record<string, string> = {}) {
    return this.json<{ activities: Activity[]; count: number }>(
      await this.getActivitiesRaw(params)
    );
  }

  public getActivityRaw(id: string) {
    return this.request.get(`/api/v1/activities/${id}`, { headers: this.headers });
  }

  public deleteActivityRaw(id: string) {
    return this.request.delete(`/api/v1/activities/${id}`, { headers: this.headers });
  }

  // --- Market data (requires the admin role) --------------------------------

  public setMarketDataRaw(dataSource: string, symbol: string, marketData: MarketDataPoint[]) {
    return this.request.post(`/api/v1/market-data/${dataSource}/${symbol}`, {
      data: { marketData },
      headers: this.headers
    });
  }

  public async setMarketData(dataSource: string, symbol: string, marketData: MarketDataPoint[]) {
    const response = await this.setMarketDataRaw(dataSource, symbol, marketData);
    expect(
      response.ok(),
      `Setting market data needs an ADMIN user (the first user created in a fresh database). Status: ${response.status()}`
    ).toBeTruthy();
  }

  /** Renames an asset profile (admin only). */
  public async setAssetProfileName(dataSource: string, symbol: string, name: string) {
    const response = await this.request.patch(
      `/api/v1/admin/profile-data/${dataSource}/${symbol}`,
      { data: { name }, headers: this.headers }
    );
    expect(response.ok(), `Naming asset ${symbol} failed: ${response.status()}`).toBeTruthy();
  }

  // --- Portfolio ------------------------------------------------------------

  public async getHoldings(accountId?: string) {
    return this.json<{ holdings: Holding[] }>(
      await this.request.get('/api/v1/portfolio/holdings', {
        params: accountId ? { accounts: accountId } : {},
        headers: this.headers
      })
    );
  }

  public getPerformanceRaw(accountId?: string, range = 'max') {
    return this.request.get('/api/v2/portfolio/performance', {
      params: { range, ...(accountId ? { accounts: accountId } : {}) },
      headers: this.headers
    });
  }

  public async getPerformance(accountId?: string, range = 'max') {
    return this.json<{ performance: PortfolioPerformance }>(
      await this.getPerformanceRaw(accountId, range)
    );
  }
}
