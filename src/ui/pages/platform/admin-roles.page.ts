import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import { isOnLastListPage, NEXT_PAGE_TEST_ID } from '../common/pagination.page';
import { contactDetailsPattern, exportedOrderLines, type ShopperContact } from './order-export';

export type OrderDelivery = Readonly<Record<'name' | 'line1' | 'town' | 'county' | 'postcode' | 'country', string>>;
export type OrderItem = Readonly<{ productName: string; sizeId: string; quantity: number }>;

/** The admin area as a staff role sees it (`src/bjjeire-app` admin tabs, shop orders and the not-allowed screen, spec 007 `#9103`). */
export const ADMIN_ROLES = {
  overviewRoute: '/admin',
  competitionsRoute: '/admin/competitions',
  salesRoute: '/admin/shop/dashboard',
  paymentsRoute: '/admin/payments',
  featuresRoute: '/admin/features',
  shopOrdersRoute: '/admin/shop',
  ordersExportTestId: 'merch-admin-orders-export',
  orderShopperTestId: 'merch-admin-order-shopper',
  nextPageTestId: NEXT_PAGE_TEST_ID,
  tabsTestId: 'admin-tabs',
  notAllowedTestId: 'admin-not-allowed',
  notAllowedHeading: 'Not allowed',
  shopTab: 'Shop',
  competitionsTab: 'Competitions',
  staffTab: 'Staff',
  overviewTab: 'Overview',
  salesTab: 'Sales',
  paymentsTab: 'Payments',
  featuresTab: 'Features',
  ordersStatusFilterTestId: 'merch-admin-orders-filter',
  orderRowTestId: 'merch-admin-order-row',
  orderNumberTestId: 'merch-admin-order-number',
  markDispatchedButton: 'Mark dispatched',
  refundButton: 'Cancel and refund',
} as const;

export class AdminRolesPage {
  private readonly addressPages = new Map<string, Page>();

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

  /**
   * Opens the shop's orders in one status by their address, so the first list read is the filtered one, then pages
   * forward to the order: other tests leave newer orders behind it.
   */
  async findShopOrder(status: string, number: string): Promise<void> {
    const rows = this.page.getByTestId(ADMIN_ROLES.orderRowTestId);
    await gotoRoute(this.page, `${ADMIN_ROLES.shopOrdersRoute}?status=${status}`, rows.first());
    const firstNumber = this.page.getByTestId(ADMIN_ROLES.orderNumberTestId).first();
    while (!(await this.orderRow(number).isVisible())) {
      if (await isOnLastListPage(this.page)) throw new Error(`Order ${number} is not among the ${status} orders`);
      const previous = await firstNumber.innerText();
      await this.page.getByTestId(ADMIN_ROLES.nextPageTestId).click();
      // The pager's page number changes before the rows do (the old ones stay while the next page loads).
      await firstNumber.filter({ hasNotText: previous }).waitFor();
    }
  }

  /** Downloads the order list as the screen offers it and returns the file's text. The file stays in Playwright's temp. */
  async downloadOrderList(): Promise<string> {
    const downloaded = this.page.waitForEvent('download');
    await this.page.getByTestId(ADMIN_ROLES.ordersExportTestId).click();
    return readFile(await (await downloaded).path(), 'utf8');
  }

  /** The order's row names who it is delivered to, where, and what was bought. */
  async expectOrderDelivery(number: string, delivery: OrderDelivery, item: OrderItem): Promise<void> {
    const row = this.orderRow(number);
    const shopper = row.getByTestId(ADMIN_ROLES.orderShopperTestId);
    const { name, line1, town, county, postcode, country } = delivery;
    await expect(shopper).toContainText(name);
    // One ordered string: town and county can be the same word, so checking each part alone would miss a lost one.
    await expect(shopper).toContainText([line1, town, county, postcode, country].join(', '));
    await expect(row.getByRole('listitem')).toHaveText(`${item.productName}, ${item.sizeId} × ${item.quantity}`);
  }

  /** Nowhere in the order's row is there an email address or the shopper's phone number. */
  async expectOrderHidesContact(number: string, contact: ShopperContact): Promise<void> {
    await expect(this.orderRow(number)).not.toContainText(contactDetailsPattern(contact));
  }

  /** The downloaded list holds the order exactly once (so an empty file fails), with no contact details on its line. */
  expectExportedOrderHidesContact(csv: string, number: string, contact: ShopperContact): void {
    expect(exportedOrderLines(csv, number)).toEqual([expect.not.stringMatching(contactDetailsPattern(contact))]);
  }

  /** The order's row offers dispatch (checked first, so the row has rendered) and no refund. */
  async expectOrderOffersDispatchOnly(number: string): Promise<void> {
    const row = this.orderRow(number);
    await expect(row.getByRole('button', { name: ADMIN_ROLES.markDispatchedButton })).toBeVisible();
    await expect(row.getByRole('button', { name: ADMIN_ROLES.refundButton })).toHaveCount(0);
  }

  /** Opens an admin address directly, in a tab of its own so the first page stays as it is. */
  async openAddress(route: string): Promise<void> {
    const addressPage = await this.page.context().newPage();
    this.addressPages.set(route, addressPage);
    await gotoRoute(addressPage, route, addressPage.getByTestId(ADMIN_ROLES.tabsTestId));
  }

  /** The screen at an address opened with `openAddress` says this part of the admin area is not the role's. */
  async expectNotAllowed(route: string): Promise<void> {
    const addressPage = this.addressPages.get(route);
    if (!addressPage) throw new Error(`Open ${route} first`);
    const notice = addressPage.getByTestId(ADMIN_ROLES.notAllowedTestId);
    await expect(notice).toBeVisible();
    await expect(notice.getByRole('heading', { name: ADMIN_ROLES.notAllowedHeading })).toBeVisible();
  }
}
