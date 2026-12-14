// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { listStaffLogins } from '@api/features/platform/platform-staff.service';
import { expect, test, platformTestConfig } from './fixtures';
import { SEEDED_BOOTSTRAP_LOCATION, SEEDED_OWNER_LOGIN } from './seeded';

// Spec 007 slice 5: staff logins. The owner signs in through the staff refresh cookie the `organiser` fixture carries.
test.use(platformTestConfig);

test.describe('Platform staff UI acceptance', { tag: ['@platform', '@ui', '@desktop'] }, () => {
  test(
    'owner should be refused removing the only owner',
    { tag: ['@acceptance', '@local-sign-in'] },
    async ({ organiser, organiserApi, staffAdminPage }) => {
      await test.step('Given the seeded organisation has one active owner', async () => {
        const owners = (await listStaffLogins(organiserApi, organiser.authHeaders)).filter(
          login => login.role === 'OWNER' && login.state === 'ACTIVE',
        );
        expect(owners.map(login => login.email)).toEqual([SEEDED_OWNER_LOGIN.email]);
      });

      await test.step('When the owner opens Staff and tries to remove their own login, then to make it a manager', async () => {
        await staffAdminPage.goTo();
        await staffAdminPage.removeLogin(SEEDED_OWNER_LOGIN.email);
        await staffAdminPage.makeManagerAt(SEEDED_OWNER_LOGIN.email, SEEDED_BOOTSTRAP_LOCATION.name);
      });

      await test.step('Then each attempt shows that the organisation must keep an owner', async () => {
        await staffAdminPage.expectKeepsOneOwnerShownTwice();
      });

      await test.step("And the owner's login is still listed as an active owner", async () => {
        await staffAdminPage.expectListedAsActiveOwner(SEEDED_OWNER_LOGIN.email);
      });
    },
  );
});
