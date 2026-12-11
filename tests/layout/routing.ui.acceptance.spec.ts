// spec: specs/features/layout.md
// seed: tests/agents/seed.spec.ts
import { test, expect } from '@ui/fixtures';
import { gotoAppShell } from '@ui/support';
import { squash } from '@squash/annotations';

// The app's default page is Competitions while its flag is on (app spec 007); the browser pins both flags on.
const DEFAULT_PATH_PATTERN = /\/competitions(?:[?#]|$)/;
const DEFAULT_PAGE_HEADER_TEST_ID = 'competitions-page-header';

test.describe('Routing UI acceptance', { tag: ['@layout', '@routing', '@ui', '@desktop', '@squash'] }, () => {
  test(
    'visitor should be redirected to the default page from an unknown URL',
    {
      tag: '@acceptance',
      annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
    },
    async ({ page }) => {
      await test.step('When a visitor opens an unknown address', async () => {
        await gotoAppShell(page, '/this-page-does-not-exist');
      });

      await test.step('Then the visitor is taken to Competitions, the default page', async () => {
        await expect(page).toHaveURL(DEFAULT_PATH_PATTERN);
        await expect(page.getByTestId(DEFAULT_PAGE_HEADER_TEST_ID)).toBeVisible();
      });
    },
  );

  test(
    'visitor should see the default page when opening the root URL',
    {
      tag: '@acceptance',
      annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
    },
    async ({ page }) => {
      await test.step('When a visitor opens the home page', async () => {
        await gotoAppShell(page, '/');
      });

      await test.step('Then Competitions, the default page, is displayed', async () => {
        await expect(page).toHaveURL(DEFAULT_PATH_PATTERN);
        await expect(page.getByTestId(DEFAULT_PAGE_HEADER_TEST_ID)).toBeVisible();
      });
    },
  );
});
