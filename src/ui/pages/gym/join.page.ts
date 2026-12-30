import type { Locator, Page } from '@playwright/test';
import { TIMEOUTS } from '@shared/config/timeouts';
import { escapeRegExp, gotoRoute } from '@ui/support';
import { GYM_JOIN_COPY, GYM_JOIN_TEST_IDS, GYM_ROUTES } from './gym.constants';
import { waitUntilStill } from './settled';

/** A child the visitor signs up. The date of birth is `YYYY-MM-DD`. */
export type JoiningChild = Readonly<{ name: string; dateOfBirth: string }>;

/**
 * What a visitor fills in to join. They train themself unless `trainsSelf` is false. The waiver is signed once, with
 * their name, for everyone listed.
 */
export type JoiningVisitor = Readonly<{
  planId: string;
  name: string;
  email: string;
  discountCode?: string;
  trainsSelf?: boolean;
  children?: readonly JoiningChild[];
}>;

/** The public page where a visitor joins the gym on a plan. Only `join` submits the form. */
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

  /** Opens the page as the gym's join link for one location does. */
  async openForLocation(locationId: string): Promise<void> {
    await gotoRoute(this.page, `${GYM_ROUTES.join}?location=${encodeURIComponent(locationId)}`, this.heading);
  }

  /** Chooses the plan, signs the waiver and continues to payment. */
  async join(visitor: JoiningVisitor): Promise<void> {
    await this.page.getByTestId(GYM_JOIN_TEST_IDS.plan).selectOption(visitor.planId);
    await this.page.getByRole('textbox', { name: GYM_JOIN_COPY.payerName }).fill(visitor.name);
    await this.page.getByRole('textbox', { name: GYM_JOIN_COPY.payerEmail }).fill(visitor.email);
    if (visitor.trainsSelf === false) {
      await this.page.getByRole('checkbox', { name: GYM_JOIN_COPY.trainSelf }).uncheck();
    }
    for (const child of visitor.children ?? []) {
      await this.addChild(child);
    }
    if (visitor.discountCode !== undefined) {
      await this.page.getByRole('textbox', { name: GYM_JOIN_COPY.discountCode }).fill(visitor.discountCode);
    }
    await this.page.getByRole('textbox', { name: GYM_JOIN_COPY.waiverSignedBy }).fill(visitor.name);
    await this.page.getByTestId(GYM_JOIN_TEST_IDS.submit).click();
  }

  /** A new child's fields are added after those already there. */
  private async addChild(child: JoiningChild): Promise<void> {
    await this.page.getByRole('button', { name: GYM_JOIN_COPY.addChild }).click();
    const fields = this.page.getByTestId(GYM_JOIN_TEST_IDS.child).last();
    await fields.getByRole('textbox', { name: GYM_JOIN_COPY.childName }).fill(child.name);
    await fields.getByLabel(GYM_JOIN_COPY.childDateOfBirth).fill(child.dateOfBirth);
  }

  /** Block until the form offers each plan and nothing is still animating. A closed list's options are never visible. */
  async waitUntilPlansListed(planNames: readonly string[]): Promise<void> {
    for (const planName of planNames) {
      await this.planChoice(planName).waitFor({ state: 'attached', timeout: TIMEOUTS.appBoot });
    }

    await waitUntilStill(this.page);
  }
}
