import { Locator, Page } from '@playwright/test';

/** Landing page and the "Sign in" dialog (Ghostfolio signs in with a security token). */
export class LoginPage {
  public readonly signInButton: Locator;
  public readonly dialog: Locator;
  public readonly securityTokenInput: Locator;
  public readonly submitButton: Locator;
  public readonly incorrectTokenMessage: Locator;

  public constructor(private readonly page: Page) {
    this.signInButton = page.locator('gf-header').getByRole('button', { name: 'Sign in' });
    this.dialog = page.getByRole('dialog');
    this.securityTokenInput = this.dialog.getByLabel('Security Token');
    this.submitButton = this.dialog.getByRole('button', { name: 'Sign in' });
    this.incorrectTokenMessage = page.getByText('Incorrect Security Token');
  }

  public async goto() {
    await this.page.goto('/en');
  }

  public async signIn(securityToken: string) {
    await this.signInButton.click();
    await this.securityTokenInput.fill(securityToken);
    await this.submitButton.click();
  }
}
