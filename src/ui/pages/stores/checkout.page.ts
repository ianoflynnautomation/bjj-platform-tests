import { expect, type Locator, type Page } from '@playwright/test';
import {
  CHECKOUT_CHANGED_HEADING,
  CHECKOUT_FIELDS,
  CHECKOUT_GUEST_NOTE,
  CHECKOUT_NI_POSTCODE_NEEDED,
  CHECKOUT_ROUTE,
  CHECKOUT_TEST_IDS,
  checkoutPayLabel,
  checkoutPriceChanged,
} from './stores.constants';

/** What a guest types into the checkout form. */
export type GuestCheckoutDetails = Readonly<{
  name: string;
  email: string;
  line1: string;
  town: string;
  county: string;
}>;

/** The merch checkout (`/shop/checkout`): the shopper's details, then the pay button that leaves for Stripe. */
export class CheckoutPage {
  constructor(private readonly page: Page) {}

  private get root(): Locator {
    return this.page.getByTestId(CHECKOUT_TEST_IDS.root);
  }

  /** Fills the guest's details (Republic of Ireland is the default country) and accepts the terms. */
  async fillGuestDetails(details: GuestCheckoutDetails): Promise<void> {
    await this.root.getByRole('textbox', { name: CHECKOUT_FIELDS.name }).fill(details.name);
    await this.root.getByRole('textbox', { name: CHECKOUT_FIELDS.email }).fill(details.email);
    await this.root.getByRole('textbox', { name: CHECKOUT_FIELDS.line1 }).fill(details.line1);
    await this.root.getByRole('textbox', { name: CHECKOUT_FIELDS.town }).fill(details.town);
    await this.root.getByRole('textbox', { name: CHECKOUT_FIELDS.county }).fill(details.county);
    await this.root.getByRole('checkbox', { name: CHECKOUT_FIELDS.terms }).check();
  }

  /** Chooses Northern Ireland as the country and gives this postcode. */
  async chooseNorthernIreland(postcode: string): Promise<void> {
    await this.root
      .getByRole('combobox', { name: CHECKOUT_FIELDS.country })
      .selectOption({ label: CHECKOUT_FIELDS.northernIreland });
    await this.root.getByRole('textbox', { name: CHECKOUT_FIELDS.postcode }).fill(postcode);
  }

  async expectNorthernIrelandPostcodeNeeded(): Promise<void> {
    await expect(this.root.getByText(CHECKOUT_NI_POSTCODE_NEEDED, { exact: true })).toBeVisible();
  }

  async expectStillAtCheckout(): Promise<void> {
    await expect(this.page).toHaveURL(url => url.pathname === CHECKOUT_ROUTE);
    await expect(this.root.getByTestId(CHECKOUT_TEST_IDS.submit)).toBeEnabled();
  }

  /** The form tells a guest that no account is needed. */
  async expectNoAccountNeeded(): Promise<void> {
    await expect(this.root.getByText(CHECKOUT_GUEST_NOTE)).toBeVisible();
  }

  /** Presses the pay button. The page then leaves for Stripe's hosted payment page. */
  async pay(): Promise<void> {
    await this.root.getByTestId(CHECKOUT_TEST_IDS.submit).click();
  }

  /** The order summary shows the items total, the delivery fee and their sum. */
  async expectOrderSummary(itemsTotal: string, delivery: string, total: string): Promise<void> {
    await expect(this.root.getByTestId(CHECKOUT_TEST_IDS.itemsTotal)).toHaveText(itemsTotal);
    await expect(this.root.getByTestId(CHECKOUT_TEST_IDS.delivery)).toHaveText(delivery);
    await expect(this.root.getByTestId(CHECKOUT_TEST_IDS.total)).toHaveText(total);
  }

  /** The form asks for a name, an email and a delivery address (line 1, town, county). */
  async expectAsksForNameEmailAndAddress(): Promise<void> {
    for (const label of [
      CHECKOUT_FIELDS.name,
      CHECKOUT_FIELDS.email,
      CHECKOUT_FIELDS.line1,
      CHECKOUT_FIELDS.town,
      CHECKOUT_FIELDS.county,
    ]) {
      await expect(this.root.getByRole('textbox', { name: label })).toBeVisible();
    }
  }

  /** The pay button names the sum. */
  async expectPayButtonNames(total: string): Promise<void> {
    await expect(this.root.getByTestId(CHECKOUT_TEST_IDS.submit)).toHaveText(checkoutPayLabel(total));
  }

  private get changes(): Locator {
    return this.root.getByTestId(CHECKOUT_TEST_IDS.changes);
  }

  /** The checkout says the basket changed, and that this product in this size now costs the price. */
  async expectToldPriceChanged(name: string, size: string, price: string): Promise<void> {
    await expect(this.changes.getByRole('heading')).toHaveText(CHECKOUT_CHANGED_HEADING);
    await expect(this.changes.getByTestId(CHECKOUT_TEST_IDS.change)).toHaveText(
      checkoutPriceChanged(name, size, price),
    );
  }
}
