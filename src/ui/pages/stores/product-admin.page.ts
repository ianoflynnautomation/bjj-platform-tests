import { expect, type Locator, type Page } from '@playwright/test';
import { expectImageLoaded, gotoRoute } from '@ui/support';
import { SHOP_ADMIN } from './stores.constants';
import type { ProductToAdd } from './stores.types';

const { products } = SHOP_ADMIN;

/** The organiser's products: the list and "Add a product" form on `/admin/shop`, and one product's editor. */
export class ProductAdminPage {
  constructor(private readonly page: Page) {}

  async openList(): Promise<void> {
    await gotoRoute(this.page, SHOP_ADMIN.route, this.page.getByTestId(SHOP_ADMIN.productListTestId));
  }

  /** Opens a product's editor by its address: the list shows only the first 100 products. */
  async openEditor(id: string): Promise<void> {
    await gotoRoute(this.page, products.route(id), this.status);
  }

  /** Opens a product's editor from its row in the list. */
  async openFromList(name: string): Promise<void> {
    await this.row(name)
      .getByRole('link', { name: products.manageLink(name) })
      .click();
    await this.status.waitFor();
  }

  private row(name: string): Locator {
    return this.page
      .getByTestId(products.rowTestId)
      .filter({ has: this.page.getByRole('link', { name: products.manageLink(name), exact: true }) });
  }

  private get status(): Locator {
    return this.page.getByTestId(products.statusTestId);
  }

  private button(name: string): Locator {
    return this.page.getByRole('button', { name, exact: true });
  }

  /** Fills in "Add a product" and saves it. Its editor opens. */
  async addProduct(product: ProductToAdd): Promise<void> {
    const { fields } = products;
    const form = this.page.getByTestId(products.formTestId);
    const field = (label: string): Locator => form.getByLabel(label, { exact: true });
    await field(fields.location).selectOption({ label: product.location });
    await field(fields.name).fill(product.name);
    await field(fields.slug).fill(product.slug);
    await field(fields.kind).selectOption({ label: product.kind });
    await field(fields.price).fill(product.price);
    await field(fields.description).fill(product.description);
    for (const [size, stock] of Object.entries(product.stock)) {
      await field(fields.soldIn(size)).check();
      await field(fields.stockOf(size)).fill(String(stock));
    }
    await this.button(products.saveDraftButton).click();
    await expect(this.page.getByRole('heading', { level: 1, name: product.name })).toBeVisible();
  }

  /** Adds a PNG photo in the editor and waits until it is one of the product's photos. */
  async addPhoto(png: Buffer): Promise<void> {
    const photos = this.page.getByTestId(products.photoTestId);
    const before = await photos.count();
    await this.page
      .getByTestId(products.photoInputTestId)
      .setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png });
    await expect(photos).toHaveCount(before + 1);
  }

  /** The editor shows exactly one photo, and it has loaded. */
  async expectOnePhoto(): Promise<void> {
    const photo = this.page.getByTestId(products.photoTestId);
    await expect(photo).toHaveCount(1);
    await expectImageLoaded(photo.getByRole('img'));
  }

  async publish(): Promise<void> {
    await this.button(products.publishButton).click();
    await expect(this.status).toHaveText(products.published);
  }

  async hide(): Promise<void> {
    await this.button(products.hideButton).click();
    await expect(this.status).toHaveText(products.hidden);
  }

  async setStock(size: string, stock: number): Promise<void> {
    const table = this.page.getByTestId(products.stockTestId);
    await table.getByLabel(products.fields.stockOf(size), { exact: true }).fill(String(stock));
    await this.button(products.saveStockButton).click();
    await expect(table.getByRole('status')).toHaveText(products.stockSaved);
  }

  /** The stock table's "Available" column for a size. */
  async expectAvailable(size: string, available: number): Promise<void> {
    const row = this.page
      .getByTestId(products.stockTestId)
      .getByRole('row')
      .filter({ has: this.page.getByRole('rowheader', { name: size, exact: true }) });
    await expect(row.getByRole('cell').last()).toHaveText(String(available));
  }

  async expectListedAs(name: string, status: string): Promise<void> {
    await expect(this.row(name).getByTestId(products.rowStatusTestId)).toHaveText(status);
  }

  async expectOffersToShowAgain(): Promise<void> {
    await expect(this.button(products.showAgainButton)).toBeEnabled();
  }
}
