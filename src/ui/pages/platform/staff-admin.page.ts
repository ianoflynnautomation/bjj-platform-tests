import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';

/** The owner's staff screen (`/admin/staff`, spec 007 slice 5): the app's copy and test ids. */
export const STAFF_ADMIN = {
  route: '/admin/staff',
  /** The API's refusal for the only active owner (`urn:bjjeire:last-owner`), shown as the app prints it. */
  keepsOneOwner: 'An organisation always keeps one owner. Make someone else an owner first.',
  /** The role and state words a login row shows, in the order the row lists them. */
  ownerRow: ['Owner', 'Every location', 'Active'],
  managerRoleValue: 'MANAGER',
  roleLabel: 'Role',
} as const;

export const STAFF_ADMIN_TEST_IDS = {
  list: 'staff-list',
  row: 'staff-row',
  edit: 'staff-edit',
  remove: 'staff-remove',
  form: 'staff-form',
  submit: 'staff-submit',
} as const;

export class StaffAdminPage {
  constructor(private readonly page: Page) {}

  private row(email: string): Locator {
    return this.page.getByTestId(STAFF_ADMIN_TEST_IDS.row).filter({ hasText: email });
  }

  private get form(): Locator {
    return this.page.getByTestId(STAFF_ADMIN_TEST_IDS.form);
  }

  /** Opens the staff screen signed in and waits for its list. */
  async goTo(): Promise<void> {
    await gotoRoute(this.page, STAFF_ADMIN.route, this.page.getByTestId(STAFF_ADMIN_TEST_IDS.list));
  }

  /** Clicks Remove on the login's row. */
  async removeLogin(email: string): Promise<void> {
    await this.row(email).getByTestId(STAFF_ADMIN_TEST_IDS.remove).click();
  }

  /** Opens the login in the edit form, chooses Manager at `locationName` and saves. */
  async makeManagerAt(email: string, locationName: string): Promise<void> {
    await this.row(email).getByTestId(STAFF_ADMIN_TEST_IDS.edit).click();
    await this.form.getByLabel(STAFF_ADMIN.roleLabel, { exact: true }).selectOption(STAFF_ADMIN.managerRoleValue);
    await this.form.getByRole('checkbox', { name: locationName, exact: true }).check();
    await this.form.getByTestId(STAFF_ADMIN_TEST_IDS.submit).click();
  }

  /** Both refusals, the list's and the form's, say the organisation must keep an owner. */
  async expectKeepsOneOwnerShownTwice(): Promise<void> {
    await expect(this.page.getByRole('alert').filter({ hasText: STAFF_ADMIN.keepsOneOwner })).toHaveCount(2);
  }

  /** The login is listed as an active owner of every location. */
  async expectListedAsActiveOwner(email: string): Promise<void> {
    await expect(this.row(email)).toContainText(STAFF_ADMIN.ownerRow.join(' · '));
  }
}
