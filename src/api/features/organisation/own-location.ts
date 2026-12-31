import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { z } from 'zod';
import { expectSchema } from '@api/support';
import { TIMEOUTS } from '@shared/config/timeouts';

// A location a test makes for itself, and the wait until its switches are readable. A location cannot be deleted, so the
// test closes it.

const LOCATION_PATH = '/api/v1/organisation/admin/location';
const FEATURE_LOCATIONS_PATH = '/api/v1/featureflag/locations';
/** The flag list is cached for 30s on each copy of the API. */
const FLAG_WAIT_MS = 41_000;
const FLAG_POLL_MS = 1_000;
const HTTP_NOT_FOUND = 404;

export const LOCATION_ADDRESS = {
  street: '1 Quay Street',
  postcode: 'D01 AB12',
  city: 'Dublin',
  country: 'IE',
} as const;

export const versionedSchema = z.object({ id: z.string().min(1), version: z.number() });
export type Versioned = z.infer<typeof versionedSchema>;

const featureLocationsSchema = z.record(z.string(), z.record(z.string(), z.boolean()));

/** An API context and the staff bearer its calls carry. */
export type StaffApi = Readonly<{ staff: APIRequestContext; staffHeaders: Readonly<Record<string, string>> }>;

export async function requireJson(response: APIResponse, label: string): Promise<unknown> {
  if (!response.ok()) throw new Error(`${label} → ${response.status()}\n${await response.text()}`);
  return response.json() as unknown;
}

/** An open location in Dublin, priced in euro. */
export async function createOwnLocation(api: StaffApi, name: string): Promise<Versioned> {
  const response = await api.staff.post(LOCATION_PATH, {
    headers: api.staffHeaders,
    data: { name, address: LOCATION_ADDRESS, timeZone: 'Europe/Dublin', currency: 'EUR' },
  });
  return expectSchema(versionedSchema, await requireJson(response, `POST ${LOCATION_PATH}`));
}

export async function closeOwnLocation(api: StaffApi, location: Versioned | undefined): Promise<void> {
  if (!location) return;
  const response = await api.staff.post(`${LOCATION_PATH}/${location.id}/close`, {
    headers: api.staffHeaders,
    data: { version: location.version },
  });
  if (response.ok() || response.status() === HTTP_NOT_FOUND) return;
  throw new Error(`POST close ${location.id} → ${response.status()}\n${await response.text()}`);
}

/** Waits until every one of `flags` is on at the location, and names those that are not. */
export async function waitForFlags(
  request: APIRequestContext,
  locationId: string,
  flags: readonly string[],
): Promise<void> {
  await expect
    .poll(
      async () => {
        const response = await request.get(FEATURE_LOCATIONS_PATH, { timeout: TIMEOUTS.action });
        const all = expectSchema(featureLocationsSchema, await requireJson(response, `GET ${FEATURE_LOCATIONS_PATH}`));
        return flags.filter(flag => all[locationId]?.[flag] !== true);
      },
      {
        message: `switched off at location ${locationId}`,
        intervals: [FLAG_POLL_MS],
        timeout: FLAG_WAIT_MS,
      },
    )
    .toEqual([]);
}
