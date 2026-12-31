import type { Page } from '@playwright/test';
import { PERIOD_COPY } from './insights.constants';

export type PeriodAtLocation = Readonly<{ from: string; to: string; locationId: string }>;

/** Fills the period and location that reports and attendance patterns share. The location list loads after the page. */
export async function choosePeriod(page: Page, { from, to, locationId }: PeriodAtLocation): Promise<void> {
  await page.getByRole('combobox', { name: PERIOD_COPY.location, exact: true }).selectOption(locationId);
  // The later day first, so the period is never upside down.
  await page.getByLabel(PERIOD_COPY.to, { exact: true }).fill(to);
  await page.getByLabel(PERIOD_COPY.from, { exact: true }).fill(from);
}
