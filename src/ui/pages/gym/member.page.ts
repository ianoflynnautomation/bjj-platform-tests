import { expect, type Locator, type Page } from '@playwright/test';
import { signInLocalOrganiser } from '@api/support';
import { gotoRoute } from '@ui/support';
import {
  GYM_BILLING_COPY,
  GYM_BILLING_TEST_IDS,
  GYM_MEMBER_COPY,
  GYM_MEMBER_TEST_IDS,
  GYM_PAYMENT_COPY,
  GYM_ROUTES,
} from './gym.constants';

/** A member a coach at the second location can open. */
export type CoachMember = Readonly<{
  coachEmail: string;
  memberId: string;
  memberName: string;
}>;

/** One member's profile, where a coach reads the rank that member holds. */
export class GymMemberPage {
  constructor(private readonly page: Page) {}

  private heading(memberName: string): Locator {
    return this.page.getByRole('heading', { name: memberName, level: 1, exact: true });
  }

  /** The ranks this profile lists. The history is a separate list. */
  private ranks(): Locator {
    return this.page.getByTestId(GYM_MEMBER_TEST_IDS.belts).getByRole('list', {
      name: GYM_MEMBER_COPY.belts,
      exact: true,
    });
  }

  private profile(): Locator {
    return this.page.getByTestId(GYM_MEMBER_TEST_IDS.profile);
  }

  private paymentForm(): Locator {
    return this.page.getByTestId(GYM_MEMBER_TEST_IDS.payment);
  }

  private history(): Locator {
    return this.page.getByTestId(GYM_BILLING_TEST_IDS.history);
  }

  /** Signs this browser in as the owner, without opening a page. */
  async signInAsOwner(): Promise<void> {
    await signInLocalOrganiser(this.page.context().request);
  }

  /** Records cash taken by hand on the open member, and waits for the page to say it was stored. */
  async recordCashPayment(payment: Readonly<{ amount: number; paidOn: string }>): Promise<void> {
    const form = this.paymentForm();
    await form.getByLabel(GYM_PAYMENT_COPY.amount, { exact: true }).fill(String(payment.amount));
    await form.getByLabel(GYM_PAYMENT_COPY.date, { exact: true }).fill(payment.paidOn);
    await form.getByLabel(GYM_PAYMENT_COPY.method, { exact: true }).selectOption({ label: GYM_PAYMENT_COPY.cash });
    await form.getByRole('button', { name: GYM_PAYMENT_COPY.submit, exact: true }).click();
    await form.getByRole('status').filter({ hasText: GYM_PAYMENT_COPY.recorded }).waitFor();
  }

  /** Opens the member again, so the history is read after the payment, and waits for the form and history. */
  async reopen(member: Readonly<{ memberId: string; memberName: string }>): Promise<void> {
    await this.open(member);
    await this.paymentForm().waitFor();
    await this.history().waitFor();
  }

  async expectActive(): Promise<void> {
    await expect(this.profile().getByText(GYM_MEMBER_COPY.activeState, { exact: true })).toBeVisible();
  }

  /** The member's payments, each line in full and no others. */
  async expectPayments(lines: readonly RegExp[]): Promise<void> {
    await expect(
      this.history()
        .getByRole('list', { name: GYM_BILLING_COPY.payments, exact: true })
        .getByTestId(GYM_BILLING_TEST_IDS.payment)
        .getByRole('paragraph'),
    ).toHaveText([...lines]);
  }

  /**
   * Where the page asks how the money was taken, only hand methods are offered, and nothing on the member asks for a
   * card: a card button, link, field or embedded form would add to what this matches.
   */
  async expectNoCardAskedFor(): Promise<void> {
    const card = { name: GYM_PAYMENT_COPY.cardControl };
    const profile = this.profile();
    await expect(
      this.paymentForm()
        .getByRole('combobox', { name: GYM_PAYMENT_COPY.method, exact: true })
        .getByRole('option')
        .or(profile.getByRole('button', card))
        .or(profile.getByRole('link', card))
        .or(profile.getByRole('textbox', card))
        .or(profile.locator('iframe')),
    ).toHaveText([
      GYM_PAYMENT_COPY.methodPlaceholder,
      GYM_PAYMENT_COPY.cash,
      GYM_PAYMENT_COPY.bankTransfer,
      GYM_PAYMENT_COPY.other,
    ]);
  }

  /** Signs in as that coach and opens the member. The refresh cookie is what this page reads on load. */
  async openAsCoach(member: CoachMember): Promise<void> {
    await signInLocalOrganiser(this.page.context().request, member.coachEmail);
    await gotoRoute(
      this.page,
      `${GYM_ROUTES.member}/${encodeURIComponent(member.memberId)}`,
      this.heading(member.memberName),
    );
  }

  /**
   * `family` holds exactly the members with these names, and each one's own profile reads active. The browser must
   * already hold a staff sign-in.
   */
  async expectActiveMembers(
    names: readonly string[],
    family: readonly Readonly<{ memberId: string; memberName: string }>[],
  ): Promise<void> {
    const listed = family.map(member => member.memberName);
    expect(listed.sort()).toEqual([...names].sort());
    for (const member of family) {
      await this.open(member);
      await expect(
        this.page.getByTestId(GYM_MEMBER_TEST_IDS.profile).getByText(GYM_MEMBER_COPY.activeState, { exact: true }),
      ).toBeVisible();
    }
  }

  async expectHoldsRank(rankLine: string): Promise<void> {
    await expect(this.ranks().getByRole('listitem')).toHaveText(rankLine);
  }

  /** One line of the member's promotions, with its date, step and who recorded it. */
  async expectShowsPromotion(line: string): Promise<void> {
    await expect(
      this.page
        .getByTestId(GYM_MEMBER_TEST_IDS.belts)
        .getByRole('list', { name: GYM_MEMBER_COPY.promotions, exact: true })
        .getByRole('listitem'),
    ).toContainText([line]);
  }

  /** The browser must already hold a staff sign-in. */
  async open(member: Readonly<{ memberId: string; memberName: string }>): Promise<void> {
    await gotoRoute(
      this.page,
      `${GYM_ROUTES.member}/${encodeURIComponent(member.memberId)}`,
      this.heading(member.memberName),
    );
  }

  /** Exactly one row of the member's attendance names that class. A row shows only once the history has loaded. */
  async expectOneAttendanceFor(className: string): Promise<void> {
    await expect(
      this.page
        .getByTestId(GYM_MEMBER_TEST_IDS.attendance)
        .getByTestId(GYM_MEMBER_TEST_IDS.attendanceRow)
        .filter({ hasText: className }),
    ).toHaveCount(1);
  }
}
