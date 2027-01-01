import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z } from 'zod';
import { API_ROUTES, expectSchema, resourcePath, readAllPages } from '@api/support';

// The organiser's competition routes (bearer = the local organiser token). The shapes are the fields a test reads.

type Headers = Readonly<Record<string, string>>;

const divisionSchema = z.looseObject({
  discipline: z.string(),
  gender: z.string(),
  ageCategory: z.string(),
  belt: z.string(),
  weightClass: z.string(),
});
export type NewDivision = z.infer<typeof divisionSchema>;

export type NewCompetition = Readonly<{
  slug: string;
  locationId: string;
  name: string;
  description: string;
  date: string;
  venue: Readonly<{ venue: string; address: string }>;
  entryFeeCents: number;
  registrationOpensAt: string;
  registrationClosesAt: string;
  /** Places in all; none means no limit. */
  competitorLimit?: number;
  divisions: readonly NewDivision[];
}>;

const adminCompetitionSchema = z.looseObject({
  id: z.string(),
  slug: z.string(),
  locationId: z.string(),
  currency: z.string(),
  timeZone: z.string(),
  status: z.string(),
  version: z.number(),
});
export type AdminCompetition = z.infer<typeof adminCompetitionSchema>;

async function expectOk(action: string, response: APIResponse): Promise<unknown> {
  if (!response.ok()) throw new Error(`${action} → ${response.status()}\n${await response.text()}`);
  return response.json();
}

/** `POST /competition`: a draft. */
export async function createCompetition(
  request: APIRequestContext,
  headers: Headers,
  competition: NewCompetition,
): Promise<AdminCompetition> {
  const response = await request.post(API_ROUTES.competition, { headers, data: competition });
  return expectSchema(adminCompetitionSchema, await expectOk('POST competition', response));
}

/** `GET /competition/admin/{id}`: the organiser's view, drafts included. */
export async function getAdminCompetition(
  request: APIRequestContext,
  headers: Headers,
  id: string,
): Promise<AdminCompetition> {
  const response = await request.get(resourcePath(`${API_ROUTES.competition}/admin`, id), { headers });
  return expectSchema(adminCompetitionSchema, await expectOk('GET admin competition', response));
}

/** `POST /competition/{id}/publish`. */
export async function publishCompetition(request: APIRequestContext, headers: Headers, id: string): Promise<void> {
  await expectOk(
    'POST publish',
    await request.post(`${resourcePath(API_ROUTES.competition, id)}/publish`, { headers }),
  );
}

/** `PUT /competition/{id}` with every detail as it stands, except that registration closed at `closedAt`. */
export async function closeRegistration(
  request: APIRequestContext,
  headers: Headers,
  id: string,
  closedAt: Date,
): Promise<void> {
  const current = await getAdminCompetition(request, headers, id);
  const response = await request.put(resourcePath(API_ROUTES.competition, id), {
    headers,
    data: { ...current, registrationClosesAt: closedAt.toISOString() },
  });
  await expectOk('PUT competition', response);
}

const adminSignUpsPageSchema = z.looseObject({
  data: z.array(
    z.looseObject({
      displayName: z.string(),
      email: z.string().nullish(),
      phone: z.string().nullish(),
      dateOfBirth: z.string().nullish(),
    }),
  ),
});
export type AdminSignUp = z.infer<typeof adminSignUpsPageSchema>['data'][number];

/** `GET /competition/{id}/registration`: the sign-ups as the signed-in staff member may see them (first page). */
export async function readAdminSignUps(
  request: APIRequestContext,
  headers: Headers,
  id: string,
): Promise<readonly AdminSignUp[]> {
  const response = await request.get(`${resourcePath(API_ROUTES.competition, id)}/registration`, { headers });
  return expectSchema(adminSignUpsPageSchema, await expectOk('GET sign-ups', response)).data;
}

/** `POST /competition/{id}/cancel`: takes a test's competition off the site again (there is no delete). */
export async function cancelCompetition(request: APIRequestContext, headers: Headers, id: string): Promise<void> {
  await expectOk('POST cancel', await request.post(`${resourcePath(API_ROUTES.competition, id)}/cancel`, { headers }));
}

/** One row of the organiser's list: it carries no version. */
const adminCompetitionSummarySchema = z.looseObject({ id: z.string(), slug: z.string(), locationId: z.string() });
export type AdminCompetitionSummary = z.infer<typeof adminCompetitionSummarySchema>;
const adminCompetitionsPageSchema = z.looseObject({
  data: z.array(adminCompetitionSummarySchema),
  pagination: z.looseObject({ hasNextPage: z.boolean() }),
});

/** `GET /competition/admin`: every competition the organiser has, read page by page. */
export async function listAdminCompetitions(
  request: APIRequestContext,
  headers: Headers,
): Promise<readonly AdminCompetitionSummary[]> {
  return readAllPages(async page => {
    const response = await request.get(`${API_ROUTES.competition}/admin`, { headers, params: { page, pageSize: 100 } });
    return expectSchema(adminCompetitionsPageSchema, await expectOk('GET admin competitions', response));
  });
}
