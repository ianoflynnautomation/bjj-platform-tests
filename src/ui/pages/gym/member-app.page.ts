import { expect, type Locator, type Page } from '@playwright/test';
import { escapeRegExp, gotoRoute, LOCAL_ACCOUNT_SESSION_KEY, seedLocalSession } from '@ui/support';
import {
  GYM_BILLING_COPY,
  GYM_BILLING_TEST_IDS,
  GYM_MEMBER_APP_COPY,
  GYM_MEMBER_APP_TEST_IDS,
  GYM_MY_BILLING_COPY,
  GYM_PROGRESS_COPY,
  GYM_ROUTES,
} from './gym.constants';

/** Longer than a code stays on screen: the app replaces it within 30 seconds. */
const NEXT_CODE_TIMEOUT_MS = 40_000;
/** The first charge read paid 4.3s after the card was saved (measured 2026-12-30). This allows for a slow delivery. */
const FIRST_CHARGE_TIMEOUT_MS = 30_000;
const NO_PAID_INVOICE =
  'No paid invoice appeared. Check that Stripe Connect events reach the app with a matching webhook secret.';

/** The name and logo the app should show, as the tenant's public config gives them. */
export type OrganisationBrand = Readonly<{ name: string; logoUrl: string; logoWidth: number }>;

/** One line of an invoice: what it is for, and its amount as the app writes money. */
export type ChargeLine = Readonly<{ description: string; amount: string }>;

/** The member's phone app: its home, where the check-in code is shown, and the tabs beside it. */
export class GymMemberAppPage {
  constructor(private readonly page: Page) {}

  private get checkInCode(): Locator {
    return this.page.getByTestId(GYM_MEMBER_APP_TEST_IDS.checkIn);
  }

  /** Opens the app as the account `session` belongs to, once it shows that member's code. */
  async openAs(session: Readonly<{ accessToken: string; expiresAt: string }>): Promise<void> {
    await this.signInAs(session);
    await this.open();
  }

  /** Signs this browser in as the account `session` belongs to, without opening a page. */
  async signInAs(session: Readonly<{ accessToken: string; expiresAt: string }>): Promise<void> {
    await seedLocalSession(this.page, LOCAL_ACCOUNT_SESSION_KEY, session);
  }

  /** Opens the app's home, once it shows the signed-in member's code. */
  async open(): Promise<void> {
    await gotoRoute(this.page, GYM_ROUTES.memberHome, this.checkInCode);
  }

  private async openTab(tab: string, heading: string): Promise<void> {
    await this.page
      .getByRole('navigation', { name: GYM_MEMBER_APP_COPY.nav })
      .getByRole('link', { name: tab, exact: true })
      .click();
    await this.page.getByRole('heading', { name: heading, level: 1, exact: true }).waitFor();
  }

  async openTimetable(): Promise<void> {
    await this.openTab(GYM_MEMBER_APP_COPY.timetable, GYM_MEMBER_APP_COPY.timetable);
  }

  async openMembership(): Promise<void> {
    await this.openTab(GYM_MEMBER_APP_COPY.membership, GYM_MEMBER_APP_COPY.membership);
  }

  async openProgress(): Promise<void> {
    await this.openTab(GYM_MEMBER_APP_COPY.progress, GYM_PROGRESS_COPY.heading);
  }

  /** The organisation's name heading, and its logo from that address, loaded. */
  async expectShowsOrganisation(brand: OrganisationBrand): Promise<void> {
    const main = this.page.getByRole('main');
    await expect(main.getByRole('heading', { name: brand.name, level: 1, exact: true })).toBeVisible();
    const logo = main.getByRole('img', { name: brand.name, exact: true });
    await expect(logo).toHaveAttribute('src', brand.logoUrl);
    await expect(logo).toHaveJSProperty('naturalWidth', brand.logoWidth);
  }

  async expectNextBooking(line: string): Promise<void> {
    await expect(this.page.getByTestId(GYM_MEMBER_APP_TEST_IDS.nextBooking)).toHaveText(line);
  }

  /** The whole timetable, in order: one row per session, showing its date and time and nothing else. */
  async expectListsSessions(times: readonly string[]): Promise<void> {
    await expect(this.page.getByTestId(GYM_MEMBER_APP_TEST_IDS.session)).toHaveText([...times]);
  }

  /** The one membership: its plan's name and that it is active. */
  async expectShowsMembership(planName: string): Promise<void> {
    await expect(this.page.getByTestId(GYM_MEMBER_APP_TEST_IDS.membership).getByRole('paragraph')).toHaveText([
      planName,
      GYM_MEMBER_APP_COPY.active,
    ]);
  }

  /** The membership on that plan reads active. Other lines, such as the next billing date, are not judged. */
  async expectActiveMembership(planName: string): Promise<void> {
    const membership = this.page.getByTestId(GYM_MEMBER_APP_TEST_IDS.membership).filter({ hasText: planName });
    await expect(membership.getByText(GYM_MEMBER_APP_COPY.active, { exact: true })).toBeVisible();
  }

  /**
   * Reopens the member's own billing until `paid` matches. The charge is made when the payment provider's event reaches
   * the app, and the page does not refresh itself. An invoice that stays due fails.
   */
  private async openBillingOncePaid(paid: Locator): Promise<void> {
    const heading = this.page.getByRole('heading', { name: GYM_MY_BILLING_COPY.heading, level: 1, exact: true });
    await expect(async () => {
      await gotoRoute(this.page, GYM_ROUTES.myBilling, heading);
      await expect(paid).not.toHaveCount(0);
    }, NO_PAID_INVOICE).toPass({ timeout: FIRST_CHARGE_TIMEOUT_MS });
  }

  /** The paid invoices among `invoices`. */
  private onlyPaid(invoices: Locator): Locator {
    return invoices.filter({ has: this.page.getByText(GYM_BILLING_COPY.paid, { exact: true }) });
  }

  /** The line of an invoice that states its total. */
  private totalOf(invoice: Locator): Locator {
    return invoice.getByRole('paragraph').filter({ hasText: new RegExp(`^${GYM_MY_BILLING_COPY.total}`) });
  }

  private totalReading(total: string): RegExp {
    return new RegExp(`^${GYM_MY_BILLING_COPY.total}\\s*${escapeRegExp(total)}$`);
  }

  /** The member's own billing lists a paid invoice for that plan with that total. */
  async expectShowsPaidCharge(planName: string, total: string): Promise<void> {
    const paid = this.onlyPaid(this.page.getByTestId(GYM_BILLING_TEST_IDS.invoice).filter({ hasText: planName }));
    await this.openBillingOncePaid(paid);
    await expect(this.totalOf(paid)).toHaveText(this.totalReading(total));
  }

  /**
   * The member's own billing holds one invoice and no other, it is paid, its lines for that plan are exactly these, in
   * order, and its total is `total`.
   */
  async expectShowsOnePaidCharge(planName: string, lines: readonly ChargeLine[], total: string): Promise<void> {
    const invoices = this.page.getByTestId(GYM_BILLING_TEST_IDS.invoice);
    await this.openBillingOncePaid(this.onlyPaid(invoices));
    await expect(invoices).toHaveCount(1);
    await expect(invoices.getByRole('list').filter({ hasText: planName }).getByRole('listitem')).toHaveText(
      lines.map(line => new RegExp(`^${escapeRegExp(line.description)}\\s*${escapeRegExp(line.amount)}$`)),
    );
    await expect(this.totalOf(invoices)).toHaveText(this.totalReading(total));
  }

  /**
   * The code as the member sees it. The app replaces it as it expires, so read it just before each use.
   */
  async readCheckInCode(): Promise<string> {
    return this.checkInCode.innerText();
  }

  /** Waits, without reopening the app, for it to replace `previous`. Fails if that code stays on screen. */
  async expectCodeReplaced(previous: string): Promise<void> {
    await expect(this.checkInCode).not.toHaveText(previous, { timeout: NEXT_CODE_TIMEOUT_MS });
    await expect(this.checkInCode).toHaveText(/\S/);
  }
}
