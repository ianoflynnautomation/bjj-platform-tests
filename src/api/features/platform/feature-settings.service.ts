import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';
import { API_BASE_PATH, expectSchema } from '@api/support';

const ROUTE = `${API_BASE_PATH}/feature/admin`;

const featureSettingsSchema = z.array(
  z.looseObject({
    feature: z.string(),
    entitled: z.boolean(),
    scope: z.enum(['allLocations', 'chosenLocations', 'off']),
  }),
);
export type FeatureSetting = z.infer<typeof featureSettingsSchema>[number];

/** `GET /feature/admin`: the organisation's Gym and Insights switches, as an owner reads them. Read only. */
export async function readFeatureSettings(
  request: APIRequestContext,
  headers: Readonly<Record<string, string>>,
): Promise<FeatureSetting[]> {
  const response = await request.get(ROUTE, { headers });
  if (!response.ok()) throw new Error(`GET ${ROUTE} → ${response.status()}`);
  return expectSchema(featureSettingsSchema, await response.json());
}
