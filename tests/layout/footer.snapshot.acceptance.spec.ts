// spec: specs/features/layout.md
// seed: tests/agents/seed.spec.ts
import { expect, test } from '@ui/fixtures';
import { squash } from '@squash/annotations';

test.describe('Footer snapshot acceptance', { tag: ['@layout', '@footer', '@snapshot', '@desktop', '@squash'] }, () => {
  test(
    'footer quick links should keep their accessible structure',
    {
      tag: ['@smoke', '@acceptance'],
      annotation: squash({ weight: 'high', status: 'approved', nature: 'non functional', type: 'regression' }),
    },
    async ({ page }) => {
      await page.goto('/competitions');

      await expect(page.getByRole('contentinfo')).toBeVisible();
      await expect(page.getByRole('contentinfo')).toMatchAriaSnapshot({ name: 'quick-links.aria.yml' });
    },
  );

  test(
    'footer copyright should keep its accessible structure',
    {
      tag: ['@acceptance'],
      annotation: squash({ weight: 'medium', status: 'approved', nature: 'non functional', type: 'regression' }),
    },
    async ({ page }) => {
      // The line shows the current year, and the saved structure was taken in 2026. Which year it is belongs to the app's own test.
      await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
      await page.goto('/competitions');

      await expect(page.getByTestId('footer-copyright')).toBeVisible();
      await expect(page.getByTestId('footer-copyright')).toMatchAriaSnapshot({ name: 'copyright.aria.yml' });
    },
  );
});
