import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';
import { API_ROUTES, expectSchema, readAllPages, resourcePath } from '@api/support';
import type { ProductKind } from './products.types';

// The organiser's product routes (`/api/v1/product/admin`, bearer = the local organiser token). They are in the app's
// `ProductAdminController`; the shapes here are the fields a test reads, not the whole DTO.

const ADMIN_PRODUCTS = `${API_ROUTES.products}/admin`;

export type NewProduct = Readonly<{
  slug: string;
  /** An open organisation location's id: where the product sells from. */
  locationId: string;
  name: string;
  kind: ProductKind;
  description: string;
  priceCents: number;
  sizes: readonly Readonly<{ id: string; stock: number }>[];
}>;

const adminProductSchema = z.looseObject({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'HIDDEN']),
  version: z.number(),
});
export type AdminProduct = z.infer<typeof adminProductSchema>;

const adminProductsPageSchema = z.looseObject({
  data: z.array(adminProductSchema),
  pagination: z.looseObject({ hasNextPage: z.boolean() }),
});

const FULL_PAGE_SIZE = 100;

const photoSchema = z.object({ sha256: z.string().regex(/^[0-9a-f]{64}$/) });

/** A 1x1 PNG: the smallest photo the API accepts (it checks the first bytes), so a product can be published. */
export const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function expectOk(action: string, response: Awaited<ReturnType<APIRequestContext['get']>>): Promise<unknown> {
  if (!response.ok()) throw new Error(`${action} → ${response.status()}\n${await response.text()}`);
  return response.json();
}

/** `POST /product/admin`: a draft. */
export async function createProduct(
  request: APIRequestContext,
  headers: Readonly<Record<string, string>>,
  product: NewProduct,
): Promise<AdminProduct> {
  const response = await request.post(ADMIN_PRODUCTS, { headers, data: product });
  return expectSchema(adminProductSchema, await expectOk('POST product', response));
}

/** `POST /product/admin/{id}/photo`: adds the one-pixel photo a publishable product needs. */
export async function addProductPhoto(
  request: APIRequestContext,
  headers: Readonly<Record<string, string>>,
  id: string,
): Promise<string> {
  const response = await request.post(`${resourcePath(ADMIN_PRODUCTS, id)}/photo`, {
    headers,
    multipart: { file: { name: 'photo.png', mimeType: 'image/png', buffer: ONE_PIXEL_PNG } },
  });
  return expectSchema(photoSchema, await expectOk('POST product photo', response)).sha256;
}

/** `PUT /product/admin/{id}`: replaces the details. Send the product's current `version`; the answer carries the next one. */
export async function updateProduct(
  request: APIRequestContext,
  headers: Readonly<Record<string, string>>,
  id: string,
  update: NewProduct & Readonly<{ photos: readonly string[]; version: number }>,
): Promise<AdminProduct> {
  const response = await request.put(resourcePath(ADMIN_PRODUCTS, id), { headers, data: update });
  return expectSchema(adminProductSchema, await expectOk('PUT product', response));
}

/** `POST /product/admin/{id}/publish`. */
export async function publishProduct(
  request: APIRequestContext,
  headers: Readonly<Record<string, string>>,
  id: string,
): Promise<AdminProduct> {
  const response = await request.post(`${resourcePath(ADMIN_PRODUCTS, id)}/publish`, { headers });
  return expectSchema(adminProductSchema, await expectOk('POST product publish', response));
}

/** `POST /product/admin/{id}/hide`: takes a published product off sale. A 404 is fine: it is already gone. */
export async function hideProduct(
  request: APIRequestContext,
  headers: Readonly<Record<string, string>>,
  id: string,
): Promise<void> {
  const response = await request.post(`${resourcePath(ADMIN_PRODUCTS, id)}/hide`, { headers });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST product hide → ${response.status()}\n${await response.text()}`);
}

/** `DELETE /product/admin/{id}`: removes a draft (only a draft can be deleted). A 404 is fine: it is already gone. */
export async function deleteDraftProduct(
  request: APIRequestContext,
  headers: Readonly<Record<string, string>>,
  id: string,
): Promise<void> {
  const response = await request.delete(resourcePath(ADMIN_PRODUCTS, id), { headers });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`DELETE product draft → ${response.status()}\n${await response.text()}`);
}

/** Every product in the organiser's list, whatever its status. */
export async function listEveryAdminProduct(
  request: APIRequestContext,
  headers: Readonly<Record<string, string>>,
): Promise<readonly AdminProduct[]> {
  return readAllPages(async page => {
    const response = await request.get(ADMIN_PRODUCTS, { headers, params: { page, pageSize: FULL_PAGE_SIZE } });
    return expectSchema(adminProductsPageSchema, await expectOk('GET product admin', response));
  });
}

/** `GET /product/admin/{id}`. */
export async function getAdminProduct(
  request: APIRequestContext,
  headers: Readonly<Record<string, string>>,
  id: string,
): Promise<AdminProduct> {
  const response = await request.get(resourcePath(ADMIN_PRODUCTS, id), { headers });
  return expectSchema(adminProductSchema, await expectOk('GET product', response));
}
