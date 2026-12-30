import { expect, type Locator, type Page } from '@playwright/test';
import { signInLocalOrganiser } from '@api/support';
import { gotoRoute } from '@ui/support';
import { GYM_READINESS_COPY, GYM_READINESS_TEST_IDS, GYM_ROUTES } from './gym.constants';

/** One member the coach should see, with the classes they met and the rank they still hold. */
export type ReadyMember = Readonly<{
  memberName: string;
  /** What the list shows for the classes, such as "2 of 2 classes". */
  classesMet: string;
  /** The rank line while nothing has been awarded, such as "PW stripe ab12: White". */
  rankLine: string;
}>;

/** The readiness list: members who have met the next stripe, and the rank they still hold. */
export class GymReadinessPage {
  constructor(private readonly page: Page) {}

  private get heading(): Locator {
    return this.page.getByRole('heading', { name: GYM_READINESS_COPY.heading, level: 1 });
  }

  private get panel(): Locator {
    return this.page.getByTestId(GYM_READINESS_TEST_IDS.panel);
  }

  private row(memberName: string): Locator {
    return this.panel.getByTestId(GYM_READINESS_TEST_IDS.row).filter({
      has: this.page.getByText(memberName, { exact: true }),
    });
  }

  /** Signs in as that coach and opens the readiness list. The refresh cookie is what this page reads on load. */
  async openAsCoach(email: string): Promise<void> {
    await this.signInAsCoach(email);
    await this.open();
  }

  /** Signs this browser in as that coach, without opening a page. */
  async signInAsCoach(email: string): Promise<void> {
    await signInLocalOrganiser(this.page.context().request, email);
  }

  /** The browser must already hold a staff sign-in. */
  async open(): Promise<void> {
    await gotoRoute(this.page, GYM_ROUTES.readiness, this.heading);
  }

  /** Records that member's next step, with the date the form offers, and waits for the page to say it was stored. */
  async recordPromotion(memberName: string, step: string): Promise<void> {
    await this.row(memberName)
      .getByRole('button', { name: GYM_READINESS_COPY.promote(step), exact: true })
      .click();
    await this.row(memberName)
      .getByRole('form', { name: GYM_READINESS_COPY.confirmHeading(memberName), exact: true })
      .getByRole('button', { name: GYM_READINESS_COPY.confirm, exact: true })
      .click();
    await this.panel
      .getByRole('status')
      .filter({ hasText: GYM_READINESS_COPY.recorded(memberName) })
      .waitFor();
  }

  async expectListedWithClasses(member: ReadyMember): Promise<void> {
    await expect(
      this.row(member.memberName)
        .getByRole('list', { name: GYM_READINESS_COPY.met, exact: true })
        .getByText(member.classesMet, { exact: true }),
    ).toBeVisible();
  }

  async expectRankUnchanged(member: ReadyMember): Promise<void> {
    await expect(this.row(member.memberName).getByText(member.rankLine, { exact: true })).toBeVisible();
  }
}
