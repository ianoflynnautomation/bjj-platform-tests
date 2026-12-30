import type { Page } from '@playwright/test';
import { z } from 'zod';
import { GYM_TRIAL_API_ROUTES } from '@ui/pages/gym/gym.constants';
import { mockServerError } from '@ui/mocks/failure.mock';
import { mockJsonResponse, parseMockBody } from '@ui/mocks/json-response.mock';

// The pulled contract has no location switches or trial classes, so the slice checks its own mock bodies.

/** `FeatureLocationMap` in the app: each open location's organisation switches. */
const featureLocationsSchema = z.record(z.string(), z.record(z.string(), z.boolean()));

/** `TrialSessionDto` in the app. `placesLeft` is absent when the class has no capacity. */
const trialClassesSchema = z.array(
  z.strictObject({
    sessionId: z.string(),
    classId: z.string(),
    className: z.string(),
    locationId: z.string(),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
    placesLeft: z.number().int().nullable().optional(),
  }),
);

/** The one key this mock replaces in the stack's real `/config.json`. Every other key passes through. */
const runtimeConfigSchema = z.looseObject({ logoUrl: z.string() });

export const MOCK_LOGO = {
  path: '/pw-mock-logo.svg',
  width: 48,
  body: '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" fill="#c00"/></svg>',
} as const;

/**
 * Gives the organisation a logo: the local stack's `/config.json` has an empty `logoUrl`. Only that value is changed, and
 * the image at `logoUrl` is served here so it really loads. Call before the app is opened: it reads the file before it
 * renders. Remove once the stacks configure `APP_LOGO_URL`.
 */
export async function mockOrganisationLogo(page: Page, logoUrl: string): Promise<void> {
  await page.route('**/config.json', async route => {
    const response = await route.fetch();
    const config = parseMockBody(runtimeConfigSchema, await response.json(), 'runtime config');
    await route.fulfill({ response, json: { ...config, logoUrl } });
  });
  await page.route(logoUrl, route => route.fulfill({ contentType: 'image/svg+xml', body: MOCK_LOGO.body }));
}

export async function mockFeatureLocations(page: Page, body: unknown): Promise<void> {
  await mockJsonResponse(
    page,
    GYM_TRIAL_API_ROUTES.locations,
    parseMockBody(featureLocationsSchema, body, 'feature locations'),
  );
}

export async function mockTrialClassesFailure(page: Page): Promise<void> {
  await mockServerError(page, GYM_TRIAL_API_ROUTES.classes);
}

export async function mockTrialClasses(page: Page, body: unknown): Promise<void> {
  await mockJsonResponse(page, GYM_TRIAL_API_ROUTES.classes, parseMockBody(trialClassesSchema, body, 'trial classes'));
}
