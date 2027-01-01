import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRedirectedRoute, gotoRoute, sidewaysOverflow } from '@ui/support';
import { goToNextListPage, isOnLastListPage } from '../common/pagination.page';
import { SHOP_ADMIN } from './stores.constants';
import type {
  AdminOrderDetails,
  AdminOrderRow,
  BestSeller,
  DownloadedFile,
  TabFit,
  DashboardStockExpectation,
} from './stores.types';

/** The organiser's shop admin (`/admin/shop`), behind the organiser sign-in gate. */
export class ShopAdminPage {
  constructor(private readonly page: Page) {}

  private get signInPrompt(): Locator {
    return this.page.getByTestId(SHOP_ADMIN.signInTestId);
  }

  /** The gate's prompt is the anchor: an anonymous browser holds no organiser account. */
  async goTo(): Promise<void> {
    await gotoRoute(this.page, SHOP_ADMIN.route, this.signInPrompt);
  }

  /** Opens the shop admin's address while the shop is switched off, and waits until the app has left it. */
  async goToWhileShopIsOff(): Promise<void> {
    await gotoRedirectedRoute(this.page, SHOP_ADMIN.route);
  }

  async expectNoAdminScreen(): Promise<void> {
    await expect(this.page.getByTestId(SHOP_ADMIN.adminTabsTestId)).toHaveCount(0);
    await expect(this.page.getByTestId(SHOP_ADMIN.tabsTestId)).toHaveCount(0);
  }

  async expectNoSignInPrompt(): Promise<void> {
    await expect(this.signInPrompt).toHaveCount(0);
  }

  /** For a signed-in organiser (the session is seeded before navigation): the tab bar is the anchor, not the sign-in prompt. */
  async goToSignedIn(): Promise<void> {
    await gotoRoute(this.page, SHOP_ADMIN.route, this.page.getByTestId(SHOP_ADMIN.tabsTestId));
  }

  async openOrdersTab(): Promise<void> {
    await this.page.getByRole('tab', { name: SHOP_ADMIN.ordersTab }).click();
  }

  /** The merch sales dashboard is the admin area's own Sales tab (`/admin/shop/dashboard`), a link in the admin nav beside Shop. */
  async openSalesTab(): Promise<void> {
    await this.page
      .getByTestId(SHOP_ADMIN.adminTabsTestId)
      .getByRole('link', { name: SHOP_ADMIN.salesTab, exact: true })
      .click();
  }

  /** The admin area's Shop tab, once its products are listed. */
  async openShopTab(): Promise<void> {
    await this.page
      .getByTestId(SHOP_ADMIN.adminTabsTestId)
      .getByRole('link', { name: SHOP_ADMIN.shopTab, exact: true })
      .click();
    await this.page.getByTestId(SHOP_ADMIN.productListTestId).waitFor();
  }

  /** Opens the sales dashboard's address with nobody signed in and returns the requests the page made for its figures. */
  async goToDashboardSignedOut(): Promise<readonly string[]> {
    const { route, apiPath } = SHOP_ADMIN.dashboard;
    const asked: string[] = [];
    this.page.on('request', request => {
      if (new URL(request.url()).pathname === apiPath) asked.push(request.url());
    });
    await gotoRoute(this.page, route, this.signInPrompt);
    return asked;
  }

  async expectNoSalesOrStockShown(): Promise<void> {
    const { dashboard } = SHOP_ADMIN;
    for (const testId of [dashboard.totalTestId, dashboard.bestSellerRowTestId, dashboard.stockRowTestId]) {
      await expect(this.page.getByTestId(testId)).toHaveCount(0);
    }
  }

  private get salesRange(): Locator {
    return this.page.getByTestId(SHOP_ADMIN.dashboard.rangeTestId);
  }

  /** The dates the figures cover and the names of the totals, once they have loaded. */
  async readSalesSummary(): Promise<Readonly<{ range: string; totals: string[] }>> {
    const { dashboard } = SHOP_ADMIN;
    const range = await this.salesRange.innerText();
    const totals = this.page.getByTestId(dashboard.totalTestId).filter({
      has: this.page.getByTestId(dashboard.totalValueTestId).filter({ hasText: /\d/ }),
    });
    return { range, totals: await totals.locator('span:first-child').allTextContents() };
  }

  async pickSalesPeriod(label: string): Promise<void> {
    await this.page.getByTestId(SHOP_ADMIN.dashboard.periodTestId).selectOption({ label });
  }

  async expectSalesRange(text: string): Promise<void> {
    await expect(this.salesRange).toHaveText(text);
  }

  private bestSeller(product: string): Locator {
    return this.page
      .getByTestId(SHOP_ADMIN.dashboard.bestSellerRowTestId)
      .filter({ has: this.page.getByRole('rowheader', { name: product, exact: true }) });
  }

  /** The product's best-seller row lists exactly these sizes, each with its units and money. */
  async expectBestSellerSizes(product: string, { sizes }: BestSeller): Promise<void> {
    await expect(this.bestSeller(product).getByRole('listitem')).toHaveText([...sizes]);
  }

  async expectBestSellerSums(product: string, { units, money }: BestSeller): Promise<void> {
    const row = this.bestSeller(product);
    await expect(row.getByTestId(SHOP_ADMIN.dashboard.unitsTestId)).toHaveText(String(units));
    await expect(row.getByRole('cell').last()).toHaveText(money);
  }

  /** Opens the Sales tab at this screen width and measures its tabs once the figures show. */
  async measureSalesTabs(width: number): Promise<TabFit> {
    return this.measureTabs(width, SHOP_ADMIN.dashboard.route, this.salesRange);
  }

  /** Opens the Shop tab at this screen width and measures its tabs, the Shop admin's own included. */
  async measureShopTabs(width: number): Promise<TabFit> {
    return this.measureTabs(width, SHOP_ADMIN.route, this.page.getByTestId(SHOP_ADMIN.productListTestId));
  }

  private async measureTabs(width: number, route: string, loaded: Locator): Promise<TabFit> {
    const height = this.page.viewportSize()?.height ?? width;
    await this.page.setViewportSize({ width, height });
    await gotoRoute(this.page, route, loaded);
    const tabs = this.page
      .getByTestId(SHOP_ADMIN.adminTabsTestId)
      .getByRole('link')
      .or(this.page.getByTestId(SHOP_ADMIN.tabsTestId).getByRole('tab'));
    const placed = await tabs.evaluateAll(elements =>
      elements.map(element => {
        const { left, right, width: size } = element.getBoundingClientRect();
        return {
          name: element.textContent.trim(),
          // Tabs wrap onto rows, so only the sides matter: the page itself scrolls down.
          onScreen: size > 0 && left >= 0 && right <= window.innerWidth,
        };
      }),
    );
    return {
      names: placed.map(({ name }) => name),
      offScreen: placed.filter(({ onScreen }) => !onScreen).map(({ name }) => name),
      sidewaysScroll: await sidewaysOverflow(this.page),
    };
  }

  private stockRowsOf(product: string): Locator {
    const { dashboard } = SHOP_ADMIN;
    return this.page
      .getByTestId(dashboard.stockRowTestId)
      .filter({ has: this.page.getByRole('rowheader', { name: product, exact: true }) });
  }

  private async expectStockRow(row: Locator, left: number, status?: string): Promise<void> {
    const { dashboard } = SHOP_ADMIN;
    await expect(row.getByRole('cell').filter({ hasText: /^\d+$/ })).toHaveText(String(left));
    if (status !== undefined) {
      await expect(row.getByTestId(dashboard.stockStatusTestId)).toHaveText(status);
    }
  }

  /** Each named size shows the stock left, and its status badge when one is given, in the dashboard's stock table. */
  async expectStockRows(expected: readonly DashboardStockExpectation[]): Promise<void> {
    for (const { product, size, left, status } of expected) {
      const row = this.stockRowsOf(product).filter({ has: this.page.getByRole('cell', { name: size, exact: true }) });
      await expect(row).toHaveCount(1);
      await this.expectStockRow(row, left, status);
    }
  }

  /** The product lists `sizeCount` sizes and every one shows the same stock left and status. */
  async expectEverySizeStock(product: string, sizeCount: number, left: number, status: string): Promise<void> {
    const rows = this.stockRowsOf(product);
    await expect(rows).toHaveCount(sizeCount);
    for (const row of await rows.all()) {
      await this.expectStockRow(row, left, status);
    }
  }

  /** Shows only orders in the given status, named as the filter names it ("Dispatched", "Refunded"), and waits until every row has it. */
  async showOnlyOrdersWithStatus(label: string): Promise<void> {
    const { orders } = SHOP_ADMIN;
    await this.page.getByTestId(orders.statusFilterTestId).selectOption({ label });
    const statuses = this.page.getByTestId(orders.rowStatusTestId);
    await expect(statuses.filter({ hasText: label })).not.toHaveCount(0);
    await expect(statuses.filter({ hasNotText: label })).toHaveCount(0);
  }

  /** Shows only orders whose refund is pending or failed (the Refund filter's one option). */
  async showOnlyOrdersWithUnsettledRefund(): Promise<void> {
    const { orders } = SHOP_ADMIN;
    await this.page.getByTestId(orders.refundFilterTestId).selectOption({ label: orders.unsettledRefundsOption });
  }

  /** Opens the admin overview and reads the "Refunds pending or failed" count once it has loaded. */
  async goToOverview(): Promise<void> {
    const { overview } = SHOP_ADMIN;
    await gotoRoute(this.page, overview.route, this.page.getByTestId(overview.testId));
  }

  /** Reads the count on the overview page the visitor is already on. */
  async readOverviewUnsettledRefunds(): Promise<number> {
    const { overview } = SHOP_ADMIN;
    const value = this.page
      .getByTestId(overview.countTestId)
      .filter({ has: this.page.getByRole('link', { name: overview.unsettledRefundsLabel, exact: true }) })
      .getByTestId(overview.countValueTestId);
    await value.waitFor();
    return Number(await value.textContent());
  }

  private orderRow(number: string): Locator {
    const { orders } = SHOP_ADMIN;
    return this.page
      .getByTestId(orders.rowTestId)
      .filter({ has: this.page.getByTestId(orders.rowNumberTestId).getByText(number, { exact: true }) });
  }

  /** The order's status badge, with its tracking or refund note when one is given. */
  async expectOrderStatus(number: string, status: string, note?: string): Promise<void> {
    const row = this.orderRow(number);
    await expect(row.getByTestId(SHOP_ADMIN.orders.rowStatusTestId)).toHaveText(status);
    if (note !== undefined) await expect(row.getByText(note, { exact: true })).toBeVisible();
  }

  async expectOrderDetails(number: string, details: AdminOrderDetails): Promise<void> {
    const row = this.orderRow(number);
    const shopper = row.getByTestId(SHOP_ADMIN.orders.rowShopperTestId);
    await expect(row.getByRole('listitem')).toHaveText(details.item);
    await expect(row.getByText(details.total, { exact: true })).toBeVisible();
    for (const text of [details.name, details.email, details.address]) {
      await expect(shopper.getByText(text, { exact: true })).toBeVisible();
    }
  }

  /** The row is on screen and offers neither dispatch nor a refund. */
  async expectOrderOffersNoAction(number: string): Promise<void> {
    const row = this.orderRow(number);
    await expect(row).toBeVisible();
    await expect(row.getByRole('button')).toHaveCount(0);
  }

  /** The numbers of the orders on the page of the list that is showing. */
  listedOrderNumbers(): Promise<string[]> {
    return this.page.getByTestId(SHOP_ADMIN.orders.rowNumberTestId).allTextContents();
  }

  /** Pages through the filtered list until the order is on screen. Newer orders push an older one off the first page. */
  async findOrder(number: string): Promise<void> {
    const firstNumber = this.page.getByTestId(SHOP_ADMIN.orders.rowNumberTestId).first();
    while (!(await this.orderRow(number).isVisible())) {
      if (await isOnLastListPage(this.page)) throw new Error(`Order ${number} is not in the filtered list`);
      const previous = await firstNumber.innerText();
      await goToNextListPage(this.page);
      // The pager's page number changes before the rows do.
      await firstNumber.filter({ hasNotText: previous }).waitFor();
    }
  }

  /** The dates the listed orders were placed on, top to bottom, in milliseconds. Waits for `number` to be listed. */
  async listedOrderDates(number: string): Promise<number[]> {
    await this.orderRow(number).waitFor();
    const { orders } = SHOP_ADMIN;
    const cells = this.page.getByRole('cell').filter({ has: this.page.getByTestId(orders.rowNumberTestId) });
    return (await cells.locator('span:last-child').allTextContents()).map(text => Date.parse(text));
  }

  async exportOrders(): Promise<DownloadedFile> {
    const downloading = this.page.waitForEvent('download');
    await this.page.getByTestId(SHOP_ADMIN.orders.exportTestId).click();
    const download = await downloading;
    return { name: download.suggestedFilename(), text: await readFile(await download.path(), 'utf8') };
  }

  async markDispatched(number: string, trackingReference: string): Promise<void> {
    const { orders } = SHOP_ADMIN;
    const row = this.orderRow(number);
    await row.getByRole('textbox', { name: orders.trackingLabel(number) }).fill(trackingReference);
    await row.getByRole('button', { name: orders.markDispatchedButton }).click();
  }

  async expectOrdersNotice(text: string): Promise<void> {
    await expect(this.page.getByTestId(SHOP_ADMIN.orders.noticeTestId)).toHaveText(text);
  }

  /** Cancels the order with a refund, accepts the browser's confirmation and returns what it asked. */
  async cancelWithRefund(number: string): Promise<string> {
    const asking = this.page.waitForEvent('dialog');
    // The click only returns once the confirmation is answered, so both run together.
    const clicking = this.orderRow(number).getByRole('button', { name: SHOP_ADMIN.orders.refundButton }).click();
    const [question] = await Promise.all([
      asking.then(async dialog => {
        await dialog.accept();
        return dialog.message();
      }),
      clicking,
    ]);
    return question;
  }

  /** Waits for the order's row, then reads what it shows. Never acts on the row. */
  async readOrderRow(number: string): Promise<AdminOrderRow> {
    const { orders } = SHOP_ADMIN;
    const row = this.orderRow(number);
    await row.waitFor();
    const [refundNote = null] = await row.getByTestId(orders.rowRefundTestId).allTextContents();
    const [trackingNote = null] = await row.getByText(orders.trackingPrefix).allTextContents();
    return {
      status: (await row.getByTestId(orders.rowStatusTestId).textContent()) ?? '',
      refundNote,
      trackingNote,
      offersMarkDispatched: (await row.getByRole('button', { name: orders.markDispatchedButton }).count()) > 0,
      offersRetryRefund: (await row.getByRole('button', { name: orders.retryRefundButton }).count()) > 0,
    };
  }

  async expectSignInPrompt(): Promise<void> {
    await expect(this.signInPrompt.getByRole('heading', { name: SHOP_ADMIN.signInHeading })).toBeVisible();
    await expect(this.signInPrompt.getByRole('button', { name: SHOP_ADMIN.signInButton })).toBeVisible();
  }

  async expectNoProductListed(): Promise<void> {
    for (const testId of SHOP_ADMIN.listTestIds) {
      await expect(this.page.getByTestId(testId)).toHaveCount(0);
    }
  }

  /** The create form, its heading and buttons, and the product status controls. */
  async expectNoManagementControls(): Promise<void> {
    for (const testId of SHOP_ADMIN.controlTestIds) {
      await expect(this.page.getByTestId(testId)).toHaveCount(0);
    }
    await expect(this.page.getByRole('heading', { name: SHOP_ADMIN.createHeading })).toHaveCount(0);
    for (const name of SHOP_ADMIN.controlButtons) {
      await expect(this.page.getByRole('button', { name })).toHaveCount(0);
    }
  }
}
