// spec: specs/features/layout.md
// seed: tests/agents/seed.spec.ts
import { test, expect } from '@ui/fixtures';
import { ALL_FEATURES_ENABLED } from '@ui/fixtures/feature-flags.fixture';
import { COMPETITIONS_NAV_LINK, SHOP_NAV_LINK } from '@ui/pages/sections/header.constants';
import { gotoAppShell } from '@ui/support';
import { squash } from '@squash/annotations';

test.use({ featureFlagOverrides: { ...ALL_FEATURES_ENABLED, Merch: false } });

test.describe('Disabled feature UI acceptance', { tag: ['@layout', '@routing', '@ui', '@desktop', '@squash'] }, () => {
  test(
    'visitor should land on Competitions when opening Shop while merch is switched off',
    {
      tag: '@acceptance',
      annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
    },
    async ({ page }) => {
      await test.step('When a visitor opens Shop while merch is switched off', async () => {
        await gotoAppShell(page, SHOP_NAV_LINK.path);
      });

      await test.step('Then the visitor lands on Competitions', async () => {
        await expect(page).toHaveURL(/\/competitions$/);
      });
    },
  );

  test(
    'visitor should not be offered Shop in the header while merch is switched off',
    {
      tag: '@acceptance',
      annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
    },
    async ({ page, headerSection }) => {
      await test.step('When a visitor opens the home page while merch is switched off', async () => {
        await gotoAppShell(page, '/');
      });

      await test.step('Then the header offers Competitions and does not offer Shop', async () => {
        await headerSection.expectVisible();
        await headerSection.expectPageLink(COMPETITIONS_NAV_LINK.name, COMPETITIONS_NAV_LINK.path);
        await headerSection.expectNoPageLink(SHOP_NAV_LINK.name);
      });
    },
  );
});
