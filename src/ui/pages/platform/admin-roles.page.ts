import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';

/** The admin area as a staff role sees it (`src/bjjeire-app` admin tabs, shop orders and the not-allowed screen, spec 007 `#9103`). */
export const ADMIN_ROLES = {
  overviewRoute: '/admin',
  competitionsRoute: '/admin/competitions',
  tabsTestId: 'admin-tabs',
  notAllowedTestId: 'admin-not-allowed',
  notAllowedHeading: 'Not allowed',
  shopTab: 'Shop',
  competitionsTab: 'Competitions',
  staffTab: 'Staff',
  ordersStatusFilterTestId: 'merch-admin-orders-filter',
  orderRowTestId: 'merch-admin-order-row',
  orderNumberTestId: 'merch-admin-order-number',
  markDispatchedButton: 'Mark dispatched',
  refundButton: 'Cancel and refund',
} as const;

export class AdminRolesPage {
  private addressPage: Page | undefined;

  constructor(private readonly page: Page) {}

  private get tabBar(): Locator {
    return this.page.getByTestId(ADMIN_ROLES.tabsTestId);
  }

  private orderRow(number: string): Locator {
    return this.page
      .getByTestId(ADMIN_ROLES.orderRowTestId)
      .filter({ has: this.page.getByTestId(ADMIN_ROLES.orderNumberTestId).getByText(number, { exact: true }) });
  }

  /** Opens the admin area signed in and waits for its tab bar. */
  async openAdminArea(): Promise<void> {
    await gotoRoute(this.page, ADMIN_ROLES.overviewRoute, this.tabBar);
  }

  /** The bar offers the tab, and has none of the tabs the role must not see. */
  async expectTabsOffer(offered: string, absent: readonly string[]): Promise<void> {
    await expect(this.tabBar.getByRole('link', { name: offered, exact: true })).toBeVisible();
    for (const name of absent) {
      await expect(this.tabBar.getByRole('link', { name, exact: true })).toHaveCount(0);
    }
  }

  /** Opens the shop's orders through the Shop tab, showing only orders in the given status. */
  async openShopOrders(statusFilter: string, number: string): Promise<void> {
    await this.tabBar.getByRole('link', { name: ADMIN_ROLES.shopTab, exact: true }).click();
    const filter = this.page.getByTestId(ADMIN_ROLES.ordersStatusFilterTestId);
    await filter.selectOption({ label: statusFilter });
    await this.orderRow(number).waitFor();
  }

  /** The order's row offers dispatch (checked first, so the row has rendered) and no refund. */
  async expectOrderOffersDispatchOnly(number: string): Promise<void> {
    const row = this.orderRow(number);
    await expect(row.getByRole('button', { name: ADMIN_ROLES.markDispatchedButton })).toBeVisible();
    await expect(row.getByRole('button', { name: ADMIN_ROLES.refundButton })).toHaveCount(0);
  }

  /** Opens the admin competitions address directly, in a second tab so the orders stay on screen. */
  async openCompetitionsAddress(): Promise<void> {
    this.addressPage = await this.page.context().newPage();
    await gotoRoute(
      this.addressPage,
      ADMIN_ROLES.competitionsRoute,
      this.addressPage.getByTestId(ADMIN_ROLES.tabsTestId),
    );
  }

  /** The screen says this part of the admin area is not the role's. */
  async expectNotAllowed(): Promise<void> {
    if (!this.addressPage) throw new Error('Open the competitions address first');
    const notice = this.addressPage.getByTestId(ADMIN_ROLES.notAllowedTestId);
    await expect(notice).toBeVisible();
    await expect(notice.getByRole('heading', { name: ADMIN_ROLES.notAllowedHeading })).toBeVisible();
  }
}
