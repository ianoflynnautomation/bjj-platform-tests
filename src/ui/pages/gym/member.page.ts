import { expect, type Locator, type Page } from '@playwright/test';
import { signInLocalOrganiser } from '@api/support';
import { gotoRoute } from '@ui/support';
import { GYM_MEMBER_COPY, GYM_MEMBER_TEST_IDS, GYM_ROUTES } from './gym.constants';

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
