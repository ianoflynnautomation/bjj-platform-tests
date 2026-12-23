import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { z } from 'zod';
import { gotoRoute } from '@ui/support';
import { GYM_KIOSK_API_ROUTES, GYM_KIOSK_COPY, GYM_KIOSK_TEST_IDS, GYM_ROUTES } from './gym.constants';

const pairedSchema = z.object({ id: z.string().min(1) });
const checkedInSchema = z.object({ outcome: z.string(), attendanceId: z.string().min(1) });

/** The front-desk tablet: an owner pairs it once, then members show their code to it. */
export class GymKioskPage {
  constructor(private readonly page: Page) {}

  private get pairForm(): Locator {
    return this.page.getByTestId(GYM_KIOSK_TEST_IDS.pair);
  }

  private get desk(): Locator {
    return this.page.getByTestId(GYM_KIOSK_TEST_IDS.ready);
  }

  private get result(): Locator {
    return this.page.getByTestId(GYM_KIOSK_TEST_IDS.result);
  }

  /** The browser must already hold a staff sign-in. */
  async open(): Promise<void> {
    await gotoRoute(this.page, GYM_ROUTES.kiosk, this.pairForm);
  }

  /** Pairs this browser and returns the check-in point's id, which is what revokes it. */
  async pair(locationName: string, tabletName: string): Promise<string> {
    await this.pairForm
      .getByRole('combobox', { name: GYM_KIOSK_COPY.location, exact: true })
      .selectOption({ label: locationName });
    await this.pairForm.getByRole('textbox', { name: GYM_KIOSK_COPY.tabletName, exact: true }).fill(tabletName);
    const paired = this.page.waitForResponse(
      response => response.request().method() === 'POST' && response.url().endsWith(GYM_KIOSK_API_ROUTES.pair),
    );
    await this.pairForm.getByRole('button', { name: GYM_KIOSK_COPY.pair, exact: true }).click();
    return pairedSchema.parse(await (await paired).json()).id;
  }

  /** The desk form, where a code is typed. It shows once the tablet is paired. */
  async waitUntilReady(): Promise<void> {
    await this.desk.getByRole('textbox', { name: GYM_KIOSK_COPY.code, exact: true }).waitFor();
  }

  private get refusal(): Locator {
    return this.page.getByTestId(GYM_KIOSK_TEST_IDS.refusal);
  }

  async checkIn(code: string): Promise<void> {
    await this.desk.getByRole('textbox', { name: GYM_KIOSK_COPY.code, exact: true }).fill(code);
    await this.desk.getByRole('button', { name: GYM_KIOSK_COPY.checkIn, exact: true }).click();
  }

  /** Shows the code for one of today's classes and returns the answer to that attempt, accepted or not. */
  async attemptClass(code: string, className: string): Promise<Response> {
    await this.desk
      .getByRole('combobox', { name: GYM_KIOSK_COPY.session, exact: true })
      .selectOption({ label: className });
    const answered = this.page.waitForResponse(
      response => response.request().method() === 'POST' && response.url().endsWith(GYM_KIOSK_API_ROUTES.checkIn),
    );
    await this.checkIn(code);
    return answered;
  }

  /** Checks in for one of today's classes. Throws unless the tablet's check-in is accepted and recorded. */
  async checkInToClass(code: string, className: string): Promise<void> {
    const answered = await this.attemptClass(code, className);
    const result = checkedInSchema.parse(await answered.json());
    if (result.outcome !== 'allowed') throw new Error(`tablet check-in was ${result.outcome}`);
  }

  /** The tablet greets a member it lets in by name. A refusal shows no result. */
  async expectLetIn(memberName: string): Promise<void> {
    await expect(this.result).toHaveText(memberName);
  }

  async expectRefusedNotCovered(): Promise<void> {
    await expect(this.refusal).toHaveText(GYM_KIOSK_COPY.notCovered);
  }

  async expectRefusedOutsideHours(): Promise<void> {
    await expect(this.refusal).toHaveText(GYM_KIOSK_COPY.outsideHours);
  }
}
