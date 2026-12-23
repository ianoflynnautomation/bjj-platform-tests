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
