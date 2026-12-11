// spec: specs/features/accessibility.md
// seed: tests/agents/seed.spec.ts
import { TIMEOUTS } from '@shared/config/timeouts';
import { test, expect } from '@ui/fixtures';
import { expectNoWcagViolations, gotoRoute } from '@ui/support';
import { squash } from '@squash/annotations';

const ROUTES = [
  // Each page's own header. The featured competitions and the merch have their own scans: competitions "visitor should
  // find no accessibility violations on the featured BJJ Éire competitions" and shop's merch scans.
  { name: 'Competitions', path: '/competitions', readyTestId: 'competitions-page-header' },
  { name: 'Shop', path: '/shop', readyTestId: 'stores-page-header' },
] as const;

test.describe('Accessibility acceptance', { tag: ['@a11y', '@desktop', '@squash'] }, () => {
  for (const { name, path, readyTestId } of ROUTES) {
    test(
      `${name} page should have no WCAG 2.1 A/AA violations`,
      {
        tag: '@acceptance',
        annotation: squash({ weight: 'medium', status: 'approved', nature: 'non functional', type: 'regression' }),
      },
      async ({ page }) => {
        test.setTimeout(TIMEOUTS.max);
        const ready = page.getByTestId(readyTestId).first();
        await gotoRoute(page, path, ready);
        await expect(ready).toBeVisible();

        await expectNoWcagViolations(page);
      },
    );
  }
});
