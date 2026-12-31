import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z } from 'zod';
import { API_BASE_PATH, expectSchema, readAllPages } from '@api/support';

// The organiser's location routes (`/api/v1/organisation/admin/location`, bearer = the local organiser token), spec 007
// `#9110`. The shapes are the fields a test reads, not the whole DTO.

const ORGANISATION = `${API_BASE_PATH}/organisation`;
const ADMIN_LOCATIONS = `${ORGANISATION}/admin/location`;

type Headers = Readonly<Record<string, string>>;

export const locationSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  address: z.looseObject({ country: z.string(), city: z.string() }),
  timeZone: z.string(),
  currency: z.string(),
  state: z.enum(['OPEN', 'CLOSED']),
  version: z.number(),
});
export type Location = z.infer<typeof locationSchema>;

const locationsPageSchema = z.looseObject({
  data: z.array(locationSchema),
  pagination: z.looseObject({ hasNextPage: z.boolean() }),
});

const organisationSchema = z.looseObject({ name: z.string(), currency: z.string() });
export type Organisation = z.infer<typeof organisationSchema>;

async function expectOk(action: string, response: APIResponse): Promise<unknown> {
  if (!response.ok()) throw new Error(`${action} → ${response.status()}\n${await response.text()}`);
  return response.json();
}

/** `GET /organisation`: the public organisation (one per tenant). */
export async function getOrganisation(request: APIRequestContext): Promise<Organisation> {
  return expectSchema(organisationSchema, await expectOk('GET organisation', await request.get(ORGANISATION)));
}

/**
 * `GET /organisation/admin/location`: every location, open and closed, read page by page. A location cannot be deleted,
 * so a long-lived stack holds more closed test locations than one page.
 */
export async function listLocations(request: APIRequestContext, headers: Headers): Promise<readonly Location[]> {
  return readAllPages(async page => {
    const response = await request.get(ADMIN_LOCATIONS, { headers, params: { page, pageSize: 100 } });
    return expectSchema(locationsPageSchema, await expectOk('GET locations', response));
  });
}

/** `POST /organisation/admin/location/{id}/close`: a location cannot be deleted, so a test closes the one it added. */
export async function closeLocation(request: APIRequestContext, headers: Headers, location: Location): Promise<void> {
  const response = await request.post(`${ADMIN_LOCATIONS}/${location.id}/close`, {
    headers,
    data: { version: location.version },
  });
  await expectOk('POST close location', response);
}
