import { expect, type Locator, type Page } from '@playwright/test';
import { escapeRegExp, gotoRoute } from '@ui/support';
import { GYM_ROUTES, GYM_TILL_COPY, GYM_TILL_TEST_IDS } from './gym.constants';

/** The drop-in, its tax and its total, worked out from the price and rule this test set. */
export type TillQuote = Readonly<{
  line: string;
  rateLine: string;
  tax: string;
  total: string;
}>;

/** A drop-in sold to one member, and the quote the till should show before cash. */
export type DropInSale = Readonly<{
  memberName: string;
  itemLabel: string;
  quote: TillQuote;
}>;

/** The same sale once cash is taken, plus where the receipt is sent and what billing should list. */
export type DeskSale = DropInSale &
  Readonly<{
    memberId: string;
    receiptAddress: string;
    /** The cash taken, in the currency the till shows. From the price and tax rule, not the app. */
    paidAmount: string;
  }>;

/** The front desk till: sell a drop-in and take cash. */
export class GymTillPage {
  constructor(private readonly page: Page) {}

  private get heading(): Locator {
    return this.page.getByRole('heading', { name: GYM_TILL_COPY.heading, level: 1 });
  }

  private get member(): Locator {
    return this.page.getByRole('combobox', { name: GYM_TILL_COPY.member });
  }

  private get add(): Locator {
    return this.page.getByRole('combobox', { name: GYM_TILL_COPY.add });
  }

  private get sale(): Locator {
    return this.page.getByTestId(GYM_TILL_TEST_IDS.sale);
  }

  private get receipt(): Locator {
    return this.page.getByTestId(GYM_TILL_TEST_IDS.receipt);
  }

  private quote(quote: TillQuote): Locator {
    const pattern = [quote.line, quote.rateLine, quote.tax, quote.total].map(escapeRegExp).join('.*');
    return this.sale.filter({ hasText: new RegExp(pattern) });
  }

  async open(): Promise<void> {
    await gotoRoute(this.page, GYM_ROUTES.till, this.heading);
  }

  /** Readiness only: the drop-in is in the till's catalogue, which is how the desk can sell it. */
  async waitUntilDropInCanBeSold(itemLabel: string): Promise<void> {
    await this.add.getByRole('option', { name: itemLabel, exact: true }).waitFor({ state: 'attached' });
  }

  /** Readiness only: the admin chrome shows the desk is signed in. */
  async waitSignedIn(): Promise<void> {
    await this.page.getByRole('button', { name: GYM_TILL_COPY.signOut }).waitFor();
  }

  /**
   * Sells the drop-in and waits until the quote and Take cash are both on screen.
   * Cash is a later step, so a till that hides the tax until after payment stops here.
   */
  async sellDropIn(sale: DropInSale): Promise<void> {
    await this.member.selectOption({ label: sale.memberName });
    await this.add.selectOption({ label: sale.itemLabel });
    await this.page.getByRole('button', { name: GYM_TILL_COPY.addToSale }).click();
    await this.page.getByRole('button', { name: GYM_TILL_COPY.totalWithTax }).click();
    await this.quote(sale.quote).waitFor();
    await this.page.getByRole('button', { name: GYM_TILL_COPY.takeCash }).waitFor();
  }

  async takeCash(): Promise<void> {
    await this.page.getByRole('button', { name: GYM_TILL_COPY.takeCash }).click();
    await this.sale.getByRole('status').waitFor();
  }

  /** Types an address and sends the receipt. The confirmation is a later assertion. */
  async emailReceipt(address: string): Promise<void> {
    await this.receipt.getByRole('textbox', { name: GYM_TILL_COPY.receiptEmail }).fill(address);
    await this.receipt.getByRole('button', { name: GYM_TILL_COPY.sendReceipt }).click();
    await this.receipt.getByRole('status').waitFor();
  }

  async expectShowedDropInTaxAndTotal(quote: TillQuote): Promise<void> {
    await expect(this.quote(quote)).toBeVisible();
  }

  async expectPaidByCash(): Promise<void> {
    await expect(this.sale.getByRole('status')).toHaveText(GYM_TILL_COPY.paidByCash);
  }

  async expectReceiptSent(): Promise<void> {
    await expect(this.receipt.getByRole('status')).toHaveText(GYM_TILL_COPY.receiptSent);
  }
}
