import { faker } from '@faker-js/faker';
import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import { env, requireStripeTestKeys } from '@shared/config';
import { API_ROUTES, resourcePath } from './routes';
import { checkoutSessionIdOf, releaseCheckoutHold } from './stripe-test-mode';
import { newLocalApiContext, signInLocalOrganiser } from './local-sign-in';

// An unpaid order for a `@stripe-paid` spec that is not about the shop: the test's own product, published as the organiser,
// and an order an account started with its own token, left at Stripe's payment page. Nothing here belongs to a feature
// slice (a feature may not import another), so the accounts specs and any later feature use this one. The order's hold is
// always ended in teardown (the Stripe session expired, the signed expired event sent) and the product hidden again.

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/** The seeded open organisation location "BJJ Éire" (mirrors `SEEDED_OPEN_LOCATION_ID` in the stores slice). */
const SELLING_LOCATION_ID = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const TOKEN_LENGTH = 12;
const PRICE_CENTS = 3000;
const STOCK = 5;
const SIZE = 'M';
const ADMIN_PRODUCTS = `${API_ROUTES.products}/admin`;
const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const idSchema = z.looseObject({ id: z.string() });
const deliverySchema = z.looseObject({ deliveryFeeCents: z.number().int() });
const checkoutUrlSchema = z.looseObject({ checkoutUrl: z.string() });
const startedSchema = z.looseObject({
  orderId: z.string(),
  orderNumber: z.string(),
  checkoutUrl: z.string(),
});

/** An order an account started and left unpaid, as `POST /api/v1/order` answered it. */
export type UnpaidOrder = Readonly<{
  orderId: string;
  orderNumber: string;
  /** The Stripe payment page address the order was started with. */
  checkoutUrl: string;
  /** What a browser requests for `checkoutUrl`: the same address without its `#fragment`, which is never sent. */
  checkoutRequestUrl: string;
  productName: string;
}>;

/** The test's own published product: one size in stock, which one order of one can buy. */
export type OwnProduct = Readonly<{ id: string; name: string; slug: string; size: string; priceCents: number }>;

async function json(action: string, response: Awaited<ReturnType<APIRequestContext['get']>>): Promise<unknown> {
  if (!response.ok()) throw new Error(`${action} → ${response.status()}\n${await response.text()}`);
  return response.json();
}

type Headers = Readonly<Record<string, string>>;

/** Creates, photographs and publishes the test's own product (one size, M, stock 5). `published` says whether to hide or delete it. */
async function publishOwnProduct(
  api: APIRequestContext,
  upload: APIRequestContext,
  headers: Headers,
  onCreated: (id: string) => void,
): Promise<OwnProduct> {
  const token = faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });
  const name = `PW ${token}`;
  const data = {
    slug: `pw-${token}`,
    locationId: SELLING_LOCATION_ID,
    name,
    kind: 'T_SHIRT',
    description: `Created by an acceptance test (${token}).`,
    priceCents: PRICE_CENTS,
    sizes: [{ id: SIZE, stock: STOCK }],
  };
  const { id } = idSchema.parse(await json('POST product', await api.post(ADMIN_PRODUCTS, { headers, data })));
  onCreated(id);
  const path = resourcePath(ADMIN_PRODUCTS, id);
  await json(
    'POST product photo',
    await upload.post(`${path}/photo`, {
      headers,
      multipart: { file: { name: 'photo.png', mimeType: 'image/png', buffer: ONE_PIXEL_PNG } },
    }),
  );
  await json('POST product publish', await api.post(`${path}/publish`, { headers }));
  return { id, name, slug: data.slug, size: SIZE, priceCents: PRICE_CENTS };
}

/** `POST /order` with the account's token. The raw answer's payment address is handed over before validation. */
async function startAccountOrder(
  api: APIRequestContext,
  account: Readonly<{ email: string; accessToken: string }>,
  productId: string,
  onCheckoutUrl: (checkoutUrl: string) => void,
): Promise<z.infer<typeof startedSchema>> {
  const delivery = deliverySchema.parse(await json('GET delivery', await api.get(`${API_ROUTES.order}/delivery`)));
  const raw = await json(
    'POST order',
    await api.post(API_ROUTES.order, {
      headers: { authorization: `Bearer ${account.accessToken}` },
      data: {
        lines: [{ productId, sizeId: SIZE, quantity: 1, unitPriceCents: PRICE_CENTS }],
        email: account.email,
        address: {
          name: 'PW Buyer',
          line1: '1 Main Street',
          town: 'Dublin',
          county: 'Dublin',
          postcode: 'D02 X285',
          country: 'IE',
        },
        deliveryCents: delivery.deliveryFeeCents,
        acceptTerms: true,
      },
    }),
  );
  const address = checkoutUrlSchema.safeParse(raw);
  if (address.success) onCheckoutUrl(address.data.checkoutUrl);
  return startedSchema.parse(raw);
}

/** Takes the product off sale: a published one is hidden (it cannot be deleted), a draft is deleted. A 404 is fine. */
async function retireProduct(api: APIRequestContext, headers: Headers, id: string, published: boolean): Promise<void> {
  const path = resourcePath(ADMIN_PRODUCTS, id);
  const gone = published ? await api.post(`${path}/hide`, { headers }) : await api.delete(path, { headers });
  if (!gone.ok() && gone.status() !== 404) throw new Error(`Cleaning up product → ${gone.status()}`);
}

/**
 * Publishes a product of the test's own (one size, M, stock 5), starts an order for one of it with `accountToken` (the
 * email is the account's, so the order is in that account), runs `use`, then ends the order's hold at Stripe and hides the
 * product. Needs the Stripe test keys and the local organiser sign-in. The account must be saved: an order placed by an
 * account that is not saved has no account id to link to.
 */
export async function withUnpaidAccountOrder(
  playwright: PlaywrightApi,
  account: Readonly<{ email: string; accessToken: string }>,
  use: (order: UnpaidOrder) => Promise<void>,
): Promise<void> {
  const keys = requireStripeTestKeys();
  const api = await newLocalApiContext(playwright);
  const upload = await playwright.request.newContext({
    baseURL: env.apiUrl,
    ignoreHTTPSErrors: env.acceptInvalidCerts,
  });
  let productId: string | undefined;
  let published = false;
  let sessionId: string | undefined;
  try {
    const { authHeaders } = await signInLocalOrganiser(api);
    const product = await publishOwnProduct(api, upload, authHeaders, id => (productId = id));
    published = true;
    const started = await startAccountOrder(api, account, product.id, url => (sessionId = checkoutSessionIdOf(url)));
    await use({
      orderId: started.orderId,
      orderNumber: started.orderNumber,
      checkoutUrl: started.checkoutUrl,
      checkoutRequestUrl: started.checkoutUrl.split('#')[0] ?? started.checkoutUrl,
      productName: product.name,
    });
  } finally {
    try {
      if (sessionId !== undefined) await releaseCheckoutHold(api, keys, sessionId);
    } finally {
      try {
        if (productId !== undefined)
          await retireProduct(api, (await signInLocalOrganiser(api)).authHeaders, productId, published);
      } finally {
        await upload.dispose();
        await api.dispose();
      }
    }
  }
}

/** Ends the order's hold now: expires its Stripe session and sends the signed expired event. Safe to repeat (teardown does too). */
export async function endUnpaidOrderHold(playwright: PlaywrightApi, order: UnpaidOrder): Promise<void> {
  const keys = requireStripeTestKeys();
  const api = await newLocalApiContext(playwright);
  try {
    await releaseCheckoutHold(api, keys, checkoutSessionIdOf(order.checkoutUrl));
  } finally {
    await api.dispose();
  }
}

/**
 * Publishes a product of the test's own (one size, M, stock 5), runs `use`, then hides it again. For a spec whose order is
 * placed through the page: the product is the one thing the organiser's setup creates. Needs the local organiser sign-in.
 */
export async function withOwnProduct(
  playwright: PlaywrightApi,
  use: (product: OwnProduct) => Promise<void>,
): Promise<void> {
  const api = await newLocalApiContext(playwright);
  const upload = await playwright.request.newContext({
    baseURL: env.apiUrl,
    ignoreHTTPSErrors: env.acceptInvalidCerts,
  });
  let productId: string | undefined;
  let published = false;
  try {
    const { authHeaders } = await signInLocalOrganiser(api);
    const product = await publishOwnProduct(api, upload, authHeaders, id => (productId = id));
    published = true;
    await use(product);
  } finally {
    try {
      if (productId !== undefined)
        await retireProduct(api, (await signInLocalOrganiser(api)).authHeaders, productId, published);
    } finally {
      await upload.dispose();
      await api.dispose();
    }
  }
}

const accountOrdersSchema = z.looseObject({ data: z.array(z.looseObject({ number: z.string() })) });

/** The numbers of the orders `GET /api/v1/account/orders` lists for the account with this token. */
export async function listAccountOrderNumbers(request: APIRequestContext, accessToken: string): Promise<string[]> {
  const raw = await json(
    'GET account orders',
    await request.get(API_ROUTES.accountOrders, { headers: { authorization: `Bearer ${accessToken}` } }),
  );
  return accountOrdersSchema.parse(raw).data.map(order => order.number);
}
