// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { readFeatureSettings, type FeatureSetting } from '@api/features/platform/feature-settings.service';
import { expect, test, platformTestConfig } from './fixtures';
import { GYM_AND_INSIGHTS_FEATURES } from './seeded';

// Spec 010: the owner's features page. Read only: every switch on it is organisation-wide.
test.use(platformTestConfig);

test.describe('Platform features page UI acceptance', { tag: ['@platform', '@ui', '@desktop'] }, () => {
  test(
    'owner should see each feature and whether the plan includes it',
    { tag: ['@acceptance', '@local-sign-in'] },
    async ({ organiser, organiserApi, featuresAdminPage }) => {
      const settings = new Map<string, FeatureSetting>();

      await test.step('Given an owner whose plan includes every feature', async () => {
        for (const setting of await readFeatureSettings(organiserApi, organiser.authHeaders)) {
          settings.set(setting.feature, setting);
        }
        const left = GYM_AND_INSIGHTS_FEATURES.filter(({ key }) => settings.get(key)?.entitled !== true);
        expect(left, "features this stack's plan leaves out").toEqual([]);
      });

      await test.step('When they open the features page', async () => {
        await featuresAdminPage.goTo();
      });

      await test.step('Then every Gym and Insights feature is listed', async () => {
        await featuresAdminPage.expectFeatures(GYM_AND_INSIGHTS_FEATURES.map(({ name }) => name));
      });

      await test.step('And each row shows whether the plan includes it, whether it is on, and what it needs', async () => {
        for (const { key, name, needs } of GYM_AND_INSIGHTS_FEATURES) {
          await featuresAdminPage.expectFeatureFacts(name, settings.get(key)?.scope ?? 'off', needs);
        }
      });
    },
  );
});
