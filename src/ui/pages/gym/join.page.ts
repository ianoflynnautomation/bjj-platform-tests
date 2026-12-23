import type { Locator, Page } from '@playwright/test';
import { TIMEOUTS } from '@shared/config/timeouts';
import { escapeRegExp, gotoRoute } from '@ui/support';
import { GYM_JOIN_COPY, GYM_JOIN_TEST_IDS, GYM_ROUTES } from './gym.constants';
import { waitUntilStill } from './settled';

/** The public page where a visitor joins the gym on a plan. No method here submits the form. */
export class GymJoinPage {
  constructor(private readonly page: Page) {}

  private get heading(): Locator {
    return this.page.getByRole('heading', { name: GYM_JOIN_COPY.heading, level: 1 });
  }

  /** A choice reads "<plan name>: <price>", so the name is matched from the start. */
  private planChoice(planName: string): Locator {
    return this.page
      .getByTestId(GYM_JOIN_TEST_IDS.plan)
      .getByRole('option', { name: new RegExp(`^${escapeRegExp(planName)}: `) });
  }

  async open(): Promise<void> {
    await gotoRoute(this.page, GYM_ROUTES.join, this.heading);
  }

  /** Block until the form offers each plan and nothing is still animating. A closed list's options are never visible. */
  async waitUntilPlansListed(planNames: readonly string[]): Promise<void> {
    for (const planName of planNames) {
      await this.planChoice(planName).waitFor({ state: 'attached', timeout: TIMEOUTS.appBoot });
    }

    await waitUntilStill(this.page);
  }
}
