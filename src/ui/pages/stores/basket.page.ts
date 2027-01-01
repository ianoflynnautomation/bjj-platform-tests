import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRedirectedRoute, gotoRoute } from '@ui/support';
import {
  BASKET_LINE_SOLD_OUT,
  BASKET_RESUME_BUTTON,
  BASKET_ROUTE,
  BASKET_TEST_IDS,
  CHECKOUT_FIELDS,
  CHECKOUT_TEST_IDS,
  BASKET_RESUME_HELD_UNTIL,
  basketResumeNamesOrder,
  SHOP_ROUTE,
} from './stores.constants';

/** The merch basket (`/shop/basket`) and its icon in the navigation. */
export class BasketPage {
  constructor(private readonly page: Page) {}

  private get root(): Locator {
    return this.page.getByTestId(BASKET_TEST_IDS.root);
  }

  /** Opens the basket address directly, in the current tab (so the tab's session storage is kept). */
  async goTo(): Promise<void> {
    await gotoRoute(this.page, BASKET_ROUTE, this.root);
  }

  private get empty(): Locator {
    return this.root.getByTestId(BASKET_TEST_IDS.empty);
  }

  async expectEmptyBasket(): Promise<void> {
    await expect(this.empty).toBeVisible();
  }

  /** The empty basket links back to Shop; following it leads to `/shop`. */
  async expectLinkBackToShop(): Promise<void> {
    const link = this.empty.getByRole('link');
    await expect(link).toHaveAttribute('href', SHOP_ROUTE);
  }

  async expectNoCheckoutControl(): Promise<void> {
    await expect(this.root.getByTestId(BASKET_TEST_IDS.checkout)).toHaveCount(0);
  }

  /** Opens the basket's address while the shop is switched off, and waits until the app has left it. */
  async goToWhileShopIsOff(): Promise<void> {
    await gotoRedirectedRoute(this.page, BASKET_ROUTE);
  }

  async expectNoBasket(): Promise<void> {
    await expect(this.root).toHaveCount(0);
  }

  async expectNoBasketInNavigation(): Promise<void> {
    await expect(this.page.getByTestId(BASKET_TEST_IDS.badge)).toHaveCount(0);
  }

  /** Follows the basket icon in the navigation. */
  async openFromNavigation(): Promise<void> {
    await this.page.getByTestId(BASKET_TEST_IDS.badge).click();
  }

  /** The basket holds exactly one line: this product, in this size, with this quantity. */
  async expectSingleLine(name: string, size: string, quantity: number): Promise<void> {
    const lines = this.root.getByTestId(BASKET_TEST_IDS.line);
    await expect(lines).toHaveCount(1);
    await expect(lines.getByTestId(BASKET_TEST_IDS.lineName)).toHaveText(name);
    await expect(lines.getByTestId(BASKET_TEST_IDS.lineSize)).toHaveText(`Size ${size}`);
    await expect(lines.getByTestId(BASKET_TEST_IDS.lineQuantity)).toHaveValue(String(quantity));
  }

  /** The basket's only line shows this unit price (`€32.00 each`). */
  async expectSingleLinePrice(price: string): Promise<void> {
    await expect(this.root.getByTestId(BASKET_TEST_IDS.line).getByTestId(BASKET_TEST_IDS.linePrice)).toHaveText(
      `${price} each`,
    );
  }

  /** The basket's only line costs this much in all. */
  async expectSingleLineTotal(total: string): Promise<void> {
    await expect(this.root.getByTestId(BASKET_TEST_IDS.line).getByTestId(BASKET_TEST_IDS.lineTotal)).toHaveText(total);
  }

  async expectBasketTotal(total: string): Promise<void> {
    await expect(this.root.getByTestId(BASKET_TEST_IDS.itemsTotal)).toHaveText(total);
  }

  private lineOf(name: string): Locator {
    return this.root
      .getByTestId(BASKET_TEST_IDS.line)
      .filter({ has: this.page.getByTestId(BASKET_TEST_IDS.lineName).getByText(name, { exact: true }) });
  }

  async changeQuantity(name: string, quantity: number): Promise<void> {
    await this.lineOf(name).getByTestId(BASKET_TEST_IDS.lineQuantity).selectOption(String(quantity));
  }

  /** Raises the line to the highest quantity its control offers. */
  async raiseQuantityAsFarAsOffered(name: string): Promise<void> {
    const control = this.lineOf(name).getByTestId(BASKET_TEST_IDS.lineQuantity);
    await control.waitFor(); // The options are counted once, so the list must have rendered.
    await control.selectOption({ index: (await control.getByRole('option').count()) - 1 });
  }

  /** The line's quantity control offers 1 up to this many and nothing higher. */
  async expectQuantitiesOfferedUpTo(name: string, highest: number): Promise<void> {
    await expect(this.lineOf(name).getByTestId(BASKET_TEST_IDS.lineQuantity).getByRole('option')).toHaveText(
      Array.from({ length: highest }, (_unused, index) => String(index + 1)),
    );
  }

  async removeLine(name: string): Promise<void> {
    await this.lineOf(name).getByTestId(BASKET_TEST_IDS.lineRemove).click();
  }

  async expectLineSoldOut(name: string): Promise<void> {
    await expect(this.lineOf(name).getByTestId(BASKET_TEST_IDS.lineProblem)).toHaveText(BASKET_LINE_SOLD_OUT);
  }

  async expectNavigationCount(items: number): Promise<void> {
    await expect(this.page.getByTestId(BASKET_TEST_IDS.badgeCount)).toHaveText(String(items));
  }

  /** Goes on from the basket to the checkout form. */
  async goToCheckout(): Promise<void> {
    await this.root.getByTestId(BASKET_TEST_IDS.checkout).click();
    // Ready when the checkout form has rendered; not an assertion about it.
    await this.page.getByTestId(CHECKOUT_TEST_IDS.root).getByRole('textbox', { name: CHECKOUT_FIELDS.name }).waitFor();
  }

  private get resume(): Locator {
    return this.root.getByTestId(BASKET_TEST_IDS.resume);
  }

  /** The note's sentence, without the button beside it. */
  private get resumeMessage(): Locator {
    return this.resume.getByRole('paragraph');
  }

  /** The basket says an order is waiting for payment, and names its number. */
  async expectOrderWaitingForPayment(orderNumber: string): Promise<void> {
    await expect(this.resumeMessage).toHaveText(basketResumeNamesOrder(orderNumber));
  }

  /** The note says the order's items are held until a time of day. */
  async expectHeldUntilATime(): Promise<void> {
    await expect(this.resumeMessage).toHaveText(BASKET_RESUME_HELD_UNTIL);
  }

  /** Chooses "Return to payment": the page leaves for Stripe's payment page again. */
  async returnToPayment(): Promise<void> {
    await this.resume.getByRole('button', { name: BASKET_RESUME_BUTTON }).click();
  }
}
