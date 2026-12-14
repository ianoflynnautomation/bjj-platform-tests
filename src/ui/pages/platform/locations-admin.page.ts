import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';

/** The organiser's locations screen (`/admin/locations`, spec 007 `#9110`): the app's copy and test ids. */
export const LOCATIONS_ADMIN = { route: '/admin/locations', submit: 'Add location' } as const;

export const LOCATIONS_ADMIN_TEST_IDS = {
  root: 'admin-locations',
  row: 'admin-location-row',
  form: 'admin-location-form',
  submit: 'admin-location-submit',
  edit: 'admin-location-edit',
  close: 'admin-location-close',
} as const;

export const LOCATION_FORM_LABELS = {
  name: 'Name',
  street: 'Street',
  postcode: 'Postcode',
  city: 'City',
  country: 'Country',
  timeZone: 'Time zone',
  currency: 'Currency',
} as const;

export type NewLocationForm = Readonly<Record<keyof typeof LOCATION_FORM_LABELS, string>>;

export class LocationsAdminPage {
  constructor(private readonly page: Page) {}

  private get form(): Locator {
    return this.page.getByTestId(LOCATIONS_ADMIN_TEST_IDS.form);
  }

  /** Opens the locations screen signed in and waits for its list. */
  async goTo(): Promise<void> {
    await gotoRoute(this.page, LOCATIONS_ADMIN.route, this.page.getByTestId(LOCATIONS_ADMIN_TEST_IDS.row).first());
  }

  /** Fills the add form and submits it. */
  async addLocation(location: NewLocationForm): Promise<void> {
    for (const [field, label] of Object.entries(LOCATION_FORM_LABELS)) {
      await this.form.getByLabel(label, { exact: true }).fill(location[field as keyof NewLocationForm]);
    }
    await this.form.getByTestId(LOCATIONS_ADMIN_TEST_IDS.submit).click();
  }

  /** A row names the location. */
  async expectLocationListed(name: string): Promise<void> {
    await expect(this.page.getByTestId(LOCATIONS_ADMIN_TEST_IDS.row).filter({ hasText: name })).toHaveCount(1);
  }

  /** The list holds exactly this one location. */
  async expectOnlyLocation(name: string): Promise<void> {
    const rows = this.page.getByTestId(LOCATIONS_ADMIN_TEST_IDS.row);
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText(name);
  }

  /** The screen offers no add form and no edit or close control. */
  async expectNoManageControls(): Promise<void> {
    await expect(this.form).toHaveCount(0);
    await expect(this.page.getByTestId(LOCATIONS_ADMIN_TEST_IDS.edit)).toHaveCount(0);
    await expect(this.page.getByTestId(LOCATIONS_ADMIN_TEST_IDS.close)).toHaveCount(0);
  }
}
