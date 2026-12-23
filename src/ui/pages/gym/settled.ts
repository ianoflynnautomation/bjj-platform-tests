import type { Page } from '@playwright/test';

/** Block until nothing is still animating, so a scan reads the final colours. Endless animations do not count. */
export async function waitUntilStill(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(animation => animation.playState !== 'running' || animation.effect?.getTiming().iterations === Infinity),
  );
}
