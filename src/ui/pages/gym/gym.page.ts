import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute, LOCAL_ACCOUNT_SESSION_KEY } from '@ui/support';
import { GYM_BOOKING_COPY, GYM_ROUTES } from './gym.constants';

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

  async expectToldTheClassIsFull(className: string): Promise<void> {
    await expect(this.sessionRow(className)).toContainText(GYM_BOOKING_COPY.full);
  }

  async expectFirstOnTheWaitlist(className: string): Promise<void> {
    await expect(this.bookingRow(className)).toContainText(GYM_BOOKING_COPY.waitlistFirst);
  }
}
