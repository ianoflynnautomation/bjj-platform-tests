import { expect, type Locator, type Page } from '@playwright/test';
import { signInLocalOrganiser } from '@api/support';
import { gotoRoute } from '@ui/support';
import { GYM_BELT_COPY, GYM_BELT_TEST_IDS, GYM_ROUTES } from './gym.constants';

/** The adult system and the children's system, as the seed names them. */
export type ProvidedBeltSystems = Readonly<{ adult: string; children: string }>;

/** Belt systems: what the organisation provides, and which of them this location uses. */
export class GymBeltsPage {
  constructor(private readonly page: Page) {}

  private get heading(): Locator {
    return this.page.getByRole('heading', { name: GYM_BELT_COPY.heading, level: 1 });
  }

  private get systems(): Locator {
    return this.page.getByTestId(GYM_BELT_TEST_IDS.systems);
  }

  private system(name: string): Locator {
    return this.systems.getByRole('region', { name, exact: true });
  }

  /** A location marked as using this system. An unchecked box does not match. */
  private usedAt(systemName: string, locationName: string): Locator {
    return this.system(systemName)
      .getByRole('group', { name: GYM_BELT_COPY.usedAt, exact: true })
      .getByRole('checkbox', { name: locationName, exact: true, checked: true });
  }

  /**
   * Signs in as the first owner. No email is that owner (`POST /api/v1/local-sign-in` with `{}`),
   * and the refresh cookie is what this page reads on load.
   */
  async signInAsOwner(): Promise<void> {
    await signInLocalOrganiser(this.page.context().request);
  }

  async open(): Promise<void> {
    await gotoRoute(this.page, GYM_ROUTES.belts, this.heading);
  }

  async expectLists(systems: ProvidedBeltSystems): Promise<void> {
    await expect(this.system(systems.adult)).toHaveCount(1);
    await expect(this.system(systems.children)).toHaveCount(1);
  }

  async expectLocationUses(locationName: string, systems: ProvidedBeltSystems): Promise<void> {
    await expect(this.usedAt(systems.adult, locationName)).toHaveCount(1);
    await expect(this.usedAt(systems.children, locationName)).toHaveCount(1);
  }
}
