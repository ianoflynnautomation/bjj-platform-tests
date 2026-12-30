import type { APIRequestContext, Page } from '@playwright/test';
import { z } from 'zod';
import { expectSchema } from '@api/support';
import type { OrganisationBrand } from '@ui/pages/gym/member-app.page';
import { requireJson } from './class-sessions';
import { MOCK_LOGO, mockOrganisationLogo } from './mocks';

const CONFIG_PATH = '/config.json';
const publicConfigSchema = z.object({ organisationName: z.string().min(1) });

/** The name comes from the public config the stack serves, read outside the page. Only the logo is mocked. */
export async function useOrganisationBrand(
  { page, request, baseURL }: Readonly<{ page: Page; request: APIRequestContext; baseURL: string | undefined }>,
  use: (brand: OrganisationBrand) => Promise<void>,
): Promise<void> {
  const response = await request.get(CONFIG_PATH);
  const config = expectSchema(publicConfigSchema, await requireJson(response, `GET ${CONFIG_PATH}`));
  const logoUrl = new URL(MOCK_LOGO.path, baseURL).toString();
  await mockOrganisationLogo(page, logoUrl);
  await use({ name: config.organisationName, logoUrl, logoWidth: MOCK_LOGO.width });
}
