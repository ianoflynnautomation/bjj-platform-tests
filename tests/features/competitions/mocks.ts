import type { Page } from '@playwright/test';
import { competitionSummariesPageSchema } from '@api/features/competitions/competition.schemas';
import { COMPETITIONS_API_ROUTE } from '@ui/pages/competitions/competitions.constants';
import { mockServerError } from '@ui/mocks/failure.mock';
import { mockJsonResponse, parseMockBody } from '@ui/mocks/json-response.mock';

export const COMPETITION_SUMMARIES_ROUTE = COMPETITIONS_API_ROUTE;

/** The pulled contract has no BJJ Éire competition page yet; the slice's own schema checks the body. */
export async function mockCompetitionSummaries(page: Page, body: unknown): Promise<void> {
  await mockJsonResponse(
    page,
    COMPETITION_SUMMARIES_ROUTE,
    parseMockBody(competitionSummariesPageSchema, body, 'BJJ Éire competitions'),
  );
}

export async function mockCompetitionSummariesServerError(page: Page): Promise<void> {
  await mockServerError(page, COMPETITION_SUMMARIES_ROUTE);
}
