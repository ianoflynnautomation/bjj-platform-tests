import type { APIRequestContext, APIResponse } from '@playwright/test';
import { API_ROUTES, resourcePath } from '@api/support';

// The few competition routes the platform's staff journeys use, kept here because a feature never imports another.

type Headers = Readonly<Record<string, string>>;

/** A draft competition as a staff test creates and reads it: the fields an edit must send back. */
export type StaffTestCompetition = Readonly<{
  id: string;
  slug: string;
  locationId: string;
  name: string;
  description: string;
  date: string;
  venue: Readonly<{ venue: string; address: string }>;
  entryFeeCents: number;
  registrationOpensAt: string;
  registrationClosesAt: string;
  divisions: readonly Record<string, unknown>[];
  version: number;
}>;

export type NewStaffTestCompetition = Omit<StaffTestCompetition, 'id' | 'version'>;

async function expectOk(action: string, response: APIResponse): Promise<StaffTestCompetition> {
  if (!response.ok()) throw new Error(`${action} → ${response.status()}\n${await response.text()}`);
  return (await response.json()) as StaffTestCompetition;
}

/** `POST /competition` as the owner: a draft. */
export async function createDraftCompetition(
  request: APIRequestContext,
  headers: Headers,
  competition: NewStaffTestCompetition,
): Promise<StaffTestCompetition> {
  return expectOk('POST competition', await request.post(API_ROUTES.competition, { headers, data: competition }));
}

/** `GET /competition/admin/{id}` as the owner. */
export async function readCompetition(
  request: APIRequestContext,
  headers: Headers,
  id: string,
): Promise<StaffTestCompetition> {
  return expectOk(
    'GET admin competition',
    await request.get(resourcePath(`${API_ROUTES.competition}/admin`, id), { headers }),
  );
}

/** `GET /competition/admin/{id}` as the caller sees it, for a test that asserts a refusal. */
export function requestReadCompetition(request: APIRequestContext, headers: Headers, id: string): Promise<APIResponse> {
  return request.get(resourcePath(`${API_ROUTES.competition}/admin`, id), { headers });
}

/** `PUT /competition/{id}` as the caller sees it (a valid edit that renames the competition), for a test that asserts a refusal. */
export function requestCompetitionRename(
  request: APIRequestContext,
  headers: Headers,
  competition: StaffTestCompetition,
  name: string,
): Promise<APIResponse> {
  const data = {
    slug: competition.slug,
    locationId: competition.locationId,
    name,
    description: competition.description,
    date: competition.date,
    venue: competition.venue,
    entryFeeCents: competition.entryFeeCents,
    registrationOpensAt: competition.registrationOpensAt,
    registrationClosesAt: competition.registrationClosesAt,
    divisions: competition.divisions,
    version: competition.version,
  };
  return request.put(resourcePath(API_ROUTES.competition, competition.id), { headers, data });
}

/** `POST /competition/{id}/cancel` as the owner: takes the test's competition off again (there is no delete). */
export async function cancelDraftCompetition(request: APIRequestContext, headers: Headers, id: string): Promise<void> {
  const response = await request.post(`${resourcePath(API_ROUTES.competition, id)}/cancel`, { headers });
  if (!response.ok()) throw new Error(`POST cancel → ${response.status()}\n${await response.text()}`);
}
