import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';

const FEATURES_ADMIN = {
  route: '/admin/features',
  rowTestId: 'features-admin-row',
  included: 'Included in your plan',
  scopes: { allLocations: 'On for every location', chosenLocations: 'On at chosen locations', off: 'Off' },
} as const;

export type FeatureScope = keyof typeof FEATURES_ADMIN.scopes;

/** The owner's list of Gym and Insights features (`/admin/features`). Tests only read it: a switch is organisation-wide. */
export class FeaturesAdminPage {
  constructor(private readonly page: Page) {}

  private get rows(): Locator {
    return this.page.getByTestId(FEATURES_ADMIN.rowTestId);
  }

  private row(name: string): Locator {
    return this.rows.filter({ has: this.page.getByRole('heading', { level: 3, name, exact: true }) });
  }

  async goTo(): Promise<void> {
    await gotoRoute(this.page, FEATURES_ADMIN.route, this.rows.first());
  }

  /** Exactly these features are listed, in any order, each with a description under its name. */
  async expectFeatures(names: readonly string[]): Promise<void> {
    await expect(this.rows).toHaveCount(names.length);
    for (const name of names) {
      await expect(this.row(name)).toHaveCount(1);
      await expect(this.row(name).locator('h3 + p')).toHaveText(/\S/);
    }
  }

  /** The feature's row says the plan includes it, where it is on, and what it needs. */
  async expectFeatureFacts(name: string, scope: FeatureScope, needs: string): Promise<void> {
    const row = this.row(name);
    await expect(row.getByText(FEATURES_ADMIN.included, { exact: true })).toBeVisible();
    await expect(row.getByText(FEATURES_ADMIN.scopes[scope], { exact: true })).toBeVisible();
    await expect(row.getByText(`Needs: ${needs}`, { exact: true })).toBeVisible();
  }
}
