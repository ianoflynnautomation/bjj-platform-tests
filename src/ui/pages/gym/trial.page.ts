import { expect, type Locator, type Page } from '@playwright/test';
import { TIMEOUTS } from '@shared/config/timeouts';
import { gotoRoute } from '@ui/support';
import { GYM_ROUTES, GYM_TRIAL_COPY, GYM_TRIAL_TEST_IDS } from './gym.constants';
import { waitUntilStill } from './settled';

/** The public page where a visitor books a trial class. */
export class GymTrialPage {
  constructor(private readonly page: Page) {}

  private get heading(): Locator {
    return this.page.getByRole('heading', { name: GYM_TRIAL_COPY.heading, level: 1 });
  }

  private get noClassesMessage(): Locator {
    return this.page.getByRole('main').getByText(GYM_TRIAL_COPY.noClasses, { exact: true });
  }

  private get bookingForm(): Locator {
    return this.page.getByTestId(GYM_TRIAL_TEST_IDS.form);
  }

  private get loadFailure(): Locator {
    return this.page.getByRole('main').getByRole('alert').filter({ hasText: GYM_TRIAL_COPY.loadFailed });
  }

  private offeredClass(className: string): Locator {
    return this.bookingForm.getByRole('radio', { name: className });
  }

  async open(): Promise<void> {
    await gotoRoute(this.page, GYM_ROUTES.trial, this.heading);
  }

  async tryAgain(): Promise<void> {
    await this.loadFailure.getByRole('button', { name: GYM_TRIAL_COPY.retry }).click();
  }

  async expectToldClassesCouldNotBeLoaded(): Promise<void> {
    await expect(this.loadFailure).toBeVisible();
  }

  /**
   * Block until the form offers at least one of the classes and nothing is still animating, so a scan reads the final
   * colours. The page asks each Booking location in turn before the form shows, hence the boot budget.
   */
  async waitUntilAClassIsListed(classNames: readonly string[]): Promise<void> {
    await classNames
      .map(className => this.offeredClass(className))
      .reduce((either, offered) => either.or(offered))
      .first()
      .waitFor({ timeout: TIMEOUTS.appBoot });

    await waitUntilStill(this.page);
  }

  async expectClassOffered(className: string): Promise<void> {
    await expect(this.offeredClass(className)).toBeVisible();
  }

  /** Check an outcome of loading first: the failure is also absent while the classes load. */
  async expectNoLoadFailure(): Promise<void> {
    await expect(this.loadFailure).toHaveCount(0);
  }

  async expectToldNoClassesAreOpen(): Promise<void> {
    await expect(this.noClassesMessage).toBeVisible();
  }

  /** Check an outcome of loading first: the form is also absent while the classes load. */
  async expectNoBookingForm(): Promise<void> {
    await expect(this.bookingForm).toHaveCount(0);
  }
}
