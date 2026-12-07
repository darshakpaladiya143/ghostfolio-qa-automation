import { Locator, Page } from '@playwright/test';

/** Top navigation shown to a signed-in user. */
export class HeaderComponent {
  public readonly root: Locator;
  public readonly portfolioLink: Locator;
  public readonly accountsLink: Locator;
  public readonly userMenuButton: Locator;
  public readonly logOutItem: Locator;

  public constructor(page: Page) {
    this.root = page.locator('gf-header');
    this.portfolioLink = this.root.getByRole('link', { name: 'Portfolio' });
    this.accountsLink = this.root.getByRole('link', { name: 'Accounts' });
    this.userMenuButton = this.root.locator('button:has(ion-icon[name="person-circle-outline"])');
    this.logOutItem = page.getByRole('menuitem', { name: 'Log out' });
  }

  public async logOut() {
    await this.userMenuButton.click();
    await this.logOutItem.click();
  }
}
