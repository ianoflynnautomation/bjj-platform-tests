import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute, LOCAL_ACCOUNT_SESSION_KEY } from '@ui/support';
import { GYM_BOOKING_COPY, GYM_MY_BILLING_COPY, GYM_MY_BILLING_TEST_IDS, GYM_ROUTES } from './gym.constants';

const PROMOTION_ATTEMPT_TIMEOUT_MS = 2_000;
const PROMOTION_TIMEOUT_MS = 15_000;

/** A local account session, as the bookings page reads it from `sessionStorage`. */
export type GymMemberSession = Readonly<{ accessToken: string; expiresAt: string }>;

/** My bookings: the member books a class or joins the waitlist. */
export class GymBookingsPage {
  constructor(private readonly page: Page) {}

  private get heading(): Locator {
    return this.page.getByRole('heading', { name: GYM_BOOKING_COPY.heading, level: 1 });
  }

  private sessions(): Locator {
    return this.page.getByRole('list', { name: GYM_BOOKING_COPY.sessionsLabel });
  }

  private bookings(): Locator {
    return this.page.getByRole('list', { name: GYM_BOOKING_COPY.mineLabel });
  }

  private sessionRow(className: string): Locator {
    return this.sessions().getByRole('listitem').filter({ hasText: className });
  }

  private bookingRow(className: string): Locator {
    return this.bookings().getByRole('listitem').filter({ hasText: className });
  }

  /**
   * Opens My bookings signed in as `session`. Each call registers another init script, and they run in order on
   * the next load, so the latest session replaces the previous one.
   */
  async openAs(session: GymMemberSession): Promise<void> {
    const stored = JSON.stringify({ accessToken: session.accessToken, expiresAt: session.expiresAt });
    await this.page.addInitScript(
      ([key, value]) => {
        window.sessionStorage.setItem(key, value);
      },
      [LOCAL_ACCOUNT_SESSION_KEY, stored] as const,
    );
    await gotoRoute(this.page, GYM_ROUTES.bookings, this.heading);
  }

  /** Readiness only: the class is listed with a place still free. */
  async waitForAPlaceLeft(className: string): Promise<void> {
    await this.sessionRow(className).getByRole('button', { name: GYM_BOOKING_COPY.book, exact: true }).waitFor();
  }

  async book(className: string): Promise<void> {
    await this.sessionRow(className).getByRole('button', { name: GYM_BOOKING_COPY.book, exact: true }).click();
    await this.bookingRow(className).filter({ hasText: GYM_BOOKING_COPY.booked }).waitFor();
  }

  /** What the page said when the booking was made. The next action replaces it, so read it straight after `book`. */
  async readBookingConfirmation(): Promise<string> {
    return this.page
      .getByRole('status')
      .filter({ hasText: `${GYM_BOOKING_COPY.booked}.` })
      .innerText();
  }

  /** Waits for the row to end its date line with exactly `state`, so an in-time cancel is not read as a late one. */
  async cancel(className: string, state: string = GYM_BOOKING_COPY.cancelled): Promise<void> {
    await this.bookingRow(className).getByRole('button', { name: GYM_BOOKING_COPY.cancel, exact: true }).click();
    await this.bookingRow(className)
      .getByRole('paragraph')
      .filter({ hasText: new RegExp(`· ${state}$`) })
      .waitFor();
  }

  /** Readiness only: the class is listed as full, which is how a member is told before they choose the waitlist. */
  async askForPlace(className: string): Promise<void> {
    await this.sessionRow(className).filter({ hasText: GYM_BOOKING_COPY.full }).waitFor();
  }

  async joinWaitlist(className: string): Promise<void> {
    await this.sessionRow(className).getByRole('button', { name: GYM_BOOKING_COPY.joinWaitlist, exact: true }).click();
    await this.bookingRow(className).filter({ hasText: GYM_BOOKING_COPY.waitlistFirst }).waitFor();
  }

  /** Your bookings does not list the class yet, so the click is what adds the waitlist place. */
  async expectNotListedInYourBookings(className: string): Promise<void> {
    await expect(this.bookingRow(className)).toHaveCount(0);
  }

  async expectHoldsThePlace(className: string): Promise<void> {
    await expect(this.bookingRow(className)).toContainText(GYM_BOOKING_COPY.booked);
  }

  /**
   * A freed place moves the waiting member off the request thread, and an open page does not read it again, so each
   * attempt reopens My bookings.
   */
  async expectMovedIntoThePlace(session: GymMemberSession, className: string): Promise<void> {
    await expect(async () => {
      await this.openAs(session);
      await expect(this.bookingRow(className)).toContainText(GYM_BOOKING_COPY.booked, {
        timeout: PROMOTION_ATTEMPT_TIMEOUT_MS,
      });
    }).toPass({ timeout: PROMOTION_TIMEOUT_MS });
  }

  /** Books the open time `coachName` offers, and waits for the page to say so, after it has read the bookings again. */
  async bookPrivateLesson(coachName: string): Promise<void> {
    await this.page
      .getByRole('list', { name: GYM_BOOKING_COPY.openTimesLabel })
      .getByRole('listitem')
      .filter({ hasText: GYM_BOOKING_COPY.withCoach(coachName) })
      .getByRole('button', { name: GYM_BOOKING_COPY.bookPrivate, exact: true })
      .click();
    await this.page.getByRole('status').filter({ hasText: GYM_BOOKING_COPY.privateBooked }).waitFor();
  }

  /** The member's lesson in Your bookings is booked for that start. */
  async expectHoldsPrivateLesson(memberName: string, shownStart: string): Promise<void> {
    await expect(this.privateLessonRow(memberName)).toContainText(`${shownStart} · ${GYM_BOOKING_COPY.booked}`);
  }

  /**
   * The lesson's row says to pay at the desk, and nothing on the page asks for a card: a payment button, link, field or
   * embedded form would add to what this matches.
   */
  async expectMarkedToPayWithNoCard(memberName: string, shownStart: string): Promise<void> {
    const control = { name: GYM_BOOKING_COPY.paymentControl };
    const main = this.page.getByRole('main');
    await expect(
      this.privateLessonRow(memberName)
        .getByRole('paragraph')
        .or(main.getByRole('button', control))
        .or(main.getByRole('link', control))
        .or(main.getByRole('textbox', control))
        .or(main.locator('iframe')),
    ).toHaveText([
      `${GYM_BOOKING_COPY.privateLesson} · ${memberName}`,
      `${shownStart} · ${GYM_BOOKING_COPY.booked}`,
      GYM_BOOKING_COPY.payAtDesk,
    ]);
  }

  /** Opens My billing as the member who is signed in, and waits for their payer's invoices to be read. */
  async openMyBilling(): Promise<void> {
    const heading = this.page.getByRole('heading', { name: GYM_MY_BILLING_COPY.heading, level: 1, exact: true });
    await gotoRoute(this.page, GYM_ROUTES.myBilling, heading);
    await this.page.getByTestId(GYM_MY_BILLING_TEST_IDS.panel).waitFor();
  }

  /**
   * My billing lists no invoice, so it offers none to pay by card. "Update payment method" is not matched: the page
   * offers it to every payer, whatever Billing says.
   */
  async expectNoInvoiceToPay(): Promise<void> {
    const billing = this.page.getByTestId(GYM_MY_BILLING_TEST_IDS.panel);
    await expect(
      billing
        .getByText(GYM_MY_BILLING_COPY.noInvoices, { exact: true })
        .or(billing.getByRole('button', { name: GYM_MY_BILLING_COPY.payNow, exact: true })),
    ).toHaveText([GYM_MY_BILLING_COPY.noInvoices]);
  }

  private privateLessonRow(memberName: string): Locator {
    return this.bookingRow(`${GYM_BOOKING_COPY.privateLesson} · ${memberName}`);
  }

  async expectToldTheClassIsFull(className: string): Promise<void> {
    await expect(this.sessionRow(className)).toContainText(GYM_BOOKING_COPY.full);
  }

  async expectFirstOnTheWaitlist(className: string): Promise<void> {
    await expect(this.bookingRow(className)).toContainText(GYM_BOOKING_COPY.waitlistFirst);
  }
}
