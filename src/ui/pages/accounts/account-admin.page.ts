import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import {
  ACCOUNT_ADMIN_COPY,
  ACCOUNT_ADMIN_OVERVIEW_ROUTE,
  ACCOUNT_ADMIN_ROUTE,
  ACCOUNT_ADMIN_TAB_IDS,
  ACCOUNT_ADMIN_TEST_IDS as IDS,
} from './accounts.constants';

/** The organiser's account tools: find an account by its whole email and delete it on request. */
export class AccountAdminPage {
  constructor(private readonly page: Page) {}

  private get root(): Locator {
    return this.page.getByTestId(IDS.root);
  }

  private get found(): Locator {
    return this.root.getByTestId(IDS.account);
  }

  /** Opens the tools; the organiser session is already seeded by the `organiser` fixture. */
  async goTo(): Promise<void> {
    await gotoRoute(this.page, ACCOUNT_ADMIN_ROUTE, this.root);
  }

  /** Opens the admin area, then the Accounts tab by clicking it, the way the organiser reaches the tools. */
  async openAccountsTab(): Promise<void> {
    const tabs = this.page.getByTestId(ACCOUNT_ADMIN_TAB_IDS.tabs);
    await gotoRoute(this.page, ACCOUNT_ADMIN_OVERVIEW_ROUTE, tabs);
    await tabs.getByTestId(ACCOUNT_ADMIN_TAB_IDS.accountsTab).click();
    await this.root.waitFor();
  }

  /** Searches by the whole email. It does not wait for the answer: follow with `waitUntilAccountShown` or an `expect…` method. */
  async searchFor(email: string): Promise<void> {
    await this.root.getByTestId(IDS.search).getByLabel(ACCOUNT_ADMIN_COPY.searchLabel).fill(email);
    await this.root.getByTestId(IDS.searchSubmit).click();
  }

  /** Readiness only, asserts nothing: returns once the searched account is on screen. */
  async waitUntilAccountShown(): Promise<void> {
    await this.found.waitFor();
  }

  /** Chooses "Delete account", then "Delete the account" in the confirmation. It does not wait for the answer: follow with `expectDeletedNotice`. */
  async deleteAccountAndConfirm(): Promise<void> {
    await this.found.getByTestId(IDS.delete).click();
    await this.found
      .getByRole('alertdialog')
      .getByRole('button', { name: ACCOUNT_ADMIN_COPY.confirmDelete, exact: true })
      .click();
  }

  async expectDeletedNotice(): Promise<void> {
    await expect(this.root.getByTestId(IDS.deleted)).toHaveText(ACCOUNT_ADMIN_COPY.deleted);
  }

  async expectNotFoundNotice(): Promise<void> {
    await expect(this.root.getByTestId(IDS.notFound)).toHaveText(ACCOUNT_ADMIN_COPY.notFound);
  }

  async expectAccountEmail(email: string): Promise<void> {
    await expect(this.found.getByText(email, { exact: true })).toBeVisible();
  }

  async expectAccountName(name: string): Promise<void> {
    await expect(this.found.getByText(name, { exact: true })).toBeVisible();
  }

  async expectNoCompetitorDetails(): Promise<void> {
    await expect(this.found.getByText(ACCOUNT_ADMIN_COPY.noCompetitorDetails)).toBeVisible();
  }

  /** The order is found by its number, never by position: the shopper may hold more orders. */
  async expectOrderListed(number: string): Promise<void> {
    await expect(this.found.getByTestId(IDS.orderRow).filter({ hasText: number })).toBeVisible();
  }

  /** Delete is the only control in the account section: no text box, and no button but "Delete account". */
  async expectOnlyDeleteOffered(): Promise<void> {
    await expect(this.found.getByRole('textbox')).toHaveCount(0);
    await expect(this.found.getByRole('button')).toHaveText([ACCOUNT_ADMIN_COPY.deleteButton]);
  }
}
