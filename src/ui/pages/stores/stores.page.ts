import { expect, type Locator, type Page } from '@playwright/test';
import { expectImageLoaded, gotoRedirectedRoute, gotoRoute } from '@ui/support';
import { TIMEOUTS } from '@shared/config/timeouts';
import {
  MERCH_CARD_TEST_IDS,
  MERCH_SECTION,
  MERCH_OUT_OF_STOCK_COPY,
  PRODUCTS_ROUTE,
  SHOP_ROUTE,
  TEST_IDS,
} from './stores.constants';

/** Shop: BJJ Éire merch only. The store directory it used to list is retired (app spec 006). */
export class StoresPage {
  constructor(private readonly page: Page) {}

  private get header(): Locator {
    return this.page.getByTestId(TEST_IDS.header);
  }

  /** Opens Shop and waits for its header. */
  async goTo(): Promise<void> {
    await gotoRoute(this.page, SHOP_ROUTE, this.header);
  }

  /**
   * Opens Shop, waits until the merch catalogue answered with `status`, and lets the page draw it. Shop shows nothing
   * while the catalogue loads, so "no merch" means something only after that.
   */
  async goToAfterCatalogueAnswers(status: number): Promise<void> {
    const answered = this.page.waitForResponse(
      response => PRODUCTS_ROUTE.test(response.url()) && response.status() === status,
    );
    await this.goTo();
    await (await answered).finished();
    await this.page.evaluate(
      () =>
        new Promise<void>(resolve => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve();
            });
          });
        }),
    );
  }

  /** Opens Shop's address while the shop is switched off, and waits until the app has left it. */
  async goToWhileShopIsOff(): Promise<void> {
    await gotoRedirectedRoute(this.page, SHOP_ROUTE);
  }

  private get merchSection(): Locator {
    return this.page.getByTestId(MERCH_SECTION.testId);
  }

  async expectMerchSection(): Promise<void> {
    await expect(this.merchSection.getByRole('heading', { name: MERCH_SECTION.heading })).toBeVisible();
  }

  async expectNoMerchSectionOrPlaceholder(): Promise<void> {
    await expect(this.merchSection).toHaveCount(0);
    await expect(this.page.getByTestId(MERCH_CARD_TEST_IDS.card)).toHaveCount(0);
    await expect(this.page.getByRole('heading', { name: MERCH_SECTION.heading })).toHaveCount(0);
  }

  async expectHeading(): Promise<void> {
    await expect(this.page).toHaveURL(url => url.pathname === SHOP_ROUTE);
    await expect(this.header.getByTestId(TEST_IDS.headerTitle)).toBeVisible();
  }

  /** Shop's main heading is within what the visitor can see, without scrolling. */
  async expectMainHeadingOnScreen(): Promise<void> {
    await expect(this.page.getByRole('main').getByRole('heading', { level: 1, name: 'Shop' })).toBeInViewport();
  }

  private merchCard(name: string): Locator {
    return this.merchSection.getByTestId(MERCH_CARD_TEST_IDS.card).filter({
      has: this.page.getByTestId(MERCH_CARD_TEST_IDS.name).getByText(name, { exact: true }),
    });
  }

  async expectMerchOrder(names: readonly string[]): Promise<void> {
    const cardNames = this.merchSection.getByTestId(MERCH_CARD_TEST_IDS.card).getByTestId(MERCH_CARD_TEST_IDS.name);
    await expect(async () => {
      const listed = await cardNames.allTextContents();
      expect(listed.filter(listedName => names.includes(listedName))).toEqual([...names]);
    }).toPass({ timeout: TIMEOUTS.expect });
  }

  async expectMerchCardPhotoLoaded(name: string): Promise<void> {
    await expectImageLoaded(this.merchCard(name).getByTestId(MERCH_CARD_TEST_IDS.image));
  }

  async expectMerchCardName(name: string): Promise<void> {
    await expect(this.merchCard(name).getByTestId(MERCH_CARD_TEST_IDS.name)).toHaveText(name);
  }

  async expectMerchCardKind(name: string, kind: string): Promise<void> {
    await expect(this.merchCard(name).getByTestId(MERCH_CARD_TEST_IDS.kind)).toHaveText(kind);
  }

  async expectMerchCardPrice(name: string, price: string): Promise<void> {
    await expect(this.merchCard(name).getByTestId(MERCH_CARD_TEST_IDS.price)).toHaveText(price);
  }

  async expectMerchCardOutOfStock(name: string): Promise<void> {
    await expect(this.merchCard(name).getByTestId(MERCH_CARD_TEST_IDS.outOfStock)).toHaveText(MERCH_OUT_OF_STOCK_COPY);
  }

  /** Opens Shop, waits for the merch section, and checks no merch card carries this name. */
  async expectMerchCardAbsentOnShop(name: string): Promise<void> {
    await this.goTo();
    await this.expectMerchSection();
    await expect(this.merchCard(name)).toHaveCount(0);
  }

  async expectMerchCardNotOutOfStock(name: string): Promise<void> {
    await expect(this.merchCard(name).getByTestId(MERCH_CARD_TEST_IDS.outOfStock)).toHaveCount(0);
    await expect(this.merchCard(name)).not.toContainText(MERCH_OUT_OF_STOCK_COPY);
  }

  /** The card's photo address (`/api/v1/product/photo/<hash>`), read before opening the product. */
  async merchCardPhotoSrc(name: string): Promise<string> {
    const image = this.merchCard(name).getByTestId(MERCH_CARD_TEST_IDS.image);
    await expectImageLoaded(image);
    const src = await image.getAttribute('src');
    expect(src, `${name} card photo has an address`).toBeTruthy();
    return src ?? '';
  }

  async openMerchProduct(name: string): Promise<void> {
    await this.merchCard(name).getByTestId(MERCH_CARD_TEST_IDS.link).click();
  }
}
