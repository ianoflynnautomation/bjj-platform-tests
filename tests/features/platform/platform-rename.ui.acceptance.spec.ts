// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { env } from '@shared/config';
import { test, platformTestConfig } from './fixtures';

// Spec 009: the platform's infrastructure is renamed; the organisation is not. The oracle is the environment profile,
// which mirrors the gitops overlay, not the app's own /config.json. It needs no flag from the environment's API: the
// header, the footer and the title render whatever the API serves, so it runs on dev and staging too. It guards an
// invariant, so it passes before a move as well as after; it fails only if the organisation's values change.
test.use(platformTestConfig);

test.describe('Platform rename UI acceptance', { tag: ['@platform', '@ui', '@desktop'] }, () => {
  test(
    'visitor should still see BJJ Éire as the organisation after the platform rename',
    { tag: ['@smoke', '@acceptance'] },
    async ({ platformPage }) => {
      const { organisation } = env;

      await test.step('Given an environment that has moved to its renamed cluster, namespace and database', () => {
        test.info().annotations.push({ type: 'environment', description: env.profile });
      });

      await test.step('When a visitor opens the home page', async () => {
        await platformPage.openHome();
      });

      await test.step('Then the header shows "BJJ Éire"', async () => {
        await platformPage.expectHeaderOrganisationName(organisation.name);
      });

      await test.step("And the footer offers the overlay's contact email as a mailto link", async () => {
        await platformPage.expectFooterContactEmail(organisation.contactEmail);
      });

      await test.step('And the document title contains "BJJ Éire"', async () => {
        await platformPage.expectTitleContains(organisation.name);
      });

      await test.step('And no visible text says "BJJ Platform"', async () => {
        await platformPage.expectNoVisiblePlatformName();
      });
    },
  );
});
