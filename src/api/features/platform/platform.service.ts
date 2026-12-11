import type { APIResponse, APIRequestContext } from '@playwright/test';
import { env } from '@shared/config/env';

/** A page of the app's frontend (static files on the app host), requested as a crawler would. */
/** What `/config.json` serves for this stack's organisation: the oracle for the header and the footer (`#9140`). */
export type ServedOrganisation = Readonly<{ name: string; contactEmail: string; logoUrl: string }>;

export async function getServedOrganisation(request: APIRequestContext): Promise<ServedOrganisation> {
  const response = await request.get(`${env.baseUrl}/config.json`);
  if (!response.ok()) throw new Error(`/config.json answered ${response.status()}`);
  const config = (await response.json()) as Record<string, unknown>;
  const read = (key: string): string => {
    const value = config[key];
    return typeof value === 'string' ? value : '';
  };
  return { name: read('organisationName'), contactEmail: read('contactEmail'), logoUrl: read('logoUrl') };
}

export function getAppPage(request: APIRequestContext, path: string): Promise<APIResponse> {
  return request.get(`${env.baseUrl}${path}`, { headers: { accept: 'text/html' } });
}
