import { expect, test } from '../../src/fixtures/test-fixtures';
import { HeaderComponent } from '../../src/pages/header.component';
import { LoginPage } from '../../src/pages/login.page';

test.describe('Sign in with security token', () => {
  // These tests exercise the sign-in flow itself, so they start signed out.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('a valid security token signs the user in', async ({ page, session }) => {
    const loginPage = new LoginPage(page);
    const header = new HeaderComponent(page);

    await loginPage.goto();
    await loginPage.signIn(session.accessToken);

    await expect(header.portfolioLink).toBeVisible();
    await expect(header.accountsLink).toBeVisible();
    await expect(loginPage.signInButton).toBeHidden();
  });

  test('an invalid security token is rejected', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.signIn('not-a-real-token');

    await expect(loginPage.incorrectTokenMessage).toBeVisible();
    await expect(new HeaderComponent(page).portfolioLink).toBeHidden();
  });

  test('logging out returns to the public landing page', async ({ page, session }) => {
    const loginPage = new LoginPage(page);
    const header = new HeaderComponent(page);

    await loginPage.goto();
    await loginPage.signIn(session.accessToken);
    await expect(header.portfolioLink).toBeVisible();

    await header.logOut();

    await expect(loginPage.signInButton).toBeVisible();
  });
});
