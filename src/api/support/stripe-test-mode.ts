import { createHmac, randomUUID } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';
import { env, type StripeTestKeys } from '@shared/config';
import { API_ROUTES } from './routes';

// Stripe test mode for `@stripe-paid` specs. The shop and account specs never drive Stripe's hosted page: they start
// payment as a shopper would, stop at the navigation to `checkout.stripe.com`, and end a hold the way Stripe would, by
// expiring the session at Stripe and sending the signed `checkout.session.expired` event to the app's webhook. The gym
// join specs do save a test card on that page and wait for Stripe's own event; they use `deleteStripeCustomers` here to
// clean up. Nothing here may log, attach or put in an error message a key, a secret or a Stripe response body that could
// echo one.

const STRIPE_API = 'https://api.stripe.com/v1';
const SESSION_ID = /cs_test_[A-Za-z0-9]+/;
const ALREADY_ENDED_STATUS = 400;
const NOT_FOUND_STATUS = 404;
const MAX_CONNECTED_ACCOUNTS = 100;
/** A stalled Stripe call must not use up a fixture's teardown budget. */
const STRIPE_CALL_TIMEOUT_MS = 15_000;

/** The Stripe Checkout session id inside a hosted Checkout address (`https://checkout.stripe.com/c/pay/cs_test_…`). */
export function checkoutSessionIdOf(checkoutUrl: string): string {
  const id = SESSION_ID.exec(checkoutUrl)?.[0];
  if (id === undefined)
    throw new Error(`The address ${new URL(checkoutUrl).origin} carries no Stripe test session id.`);
  return id;
}

const sessionSchema = z.looseObject({ id: z.string(), status: z.string().nullish() });
type StripeSession = z.infer<typeof sessionSchema>;

const errorSchema = z.object({ error: z.object({ type: z.string().optional(), code: z.string().optional() }) });

// The direct Stripe calls use Node's `fetch`, not Playwright's `APIRequestContext`: Playwright traces and the HTML report
// record request headers, and these requests carry the secret key. Only the status and Stripe's error type and code
// reach an error message.
async function failure(action: string, response: Response): Promise<Error> {
  const parsed = errorSchema.safeParse(await response.json().catch(() => undefined));
  const detail = parsed.success ? ` (${parsed.data.error.type ?? 'error'} ${parsed.data.error.code ?? ''})` : '';
  return new Error(`${action} → ${response.status}${detail}`);
}

/** `account` is the connected account to act on; without it the call is made on the platform's own account. */
function stripeFetch(
  keys: StripeTestKeys,
  path: string,
  method: 'GET' | 'POST' | 'DELETE',
  account?: string,
): Promise<Response> {
  return fetch(`${STRIPE_API}${path}`, {
    method,
    signal: AbortSignal.timeout(STRIPE_CALL_TIMEOUT_MS),
    headers: {
      authorization: `Bearer ${keys.secretKey}`,
      ...(account === undefined ? {} : { 'stripe-account': account }),
    },
  });
}

const accountListSchema = z.object({ data: z.array(z.object({ id: z.string() })) });

async function connectedAccountIds(keys: StripeTestKeys): Promise<string[]> {
  const listed = await stripeFetch(keys, `/accounts?limit=${MAX_CONNECTED_ACCOUNTS}`, 'GET');
  if (!listed.ok) throw await failure('Stripe list connected accounts', listed);
  return accountListSchema.parse(await listed.json()).data.map(({ id }) => id);
}

const customerListSchema = z.object({ data: z.array(z.object({ id: z.string(), email: z.string().nullish() })) });

/**
 * Deletes the customers the app opened for `email` on the connected accounts. `email` must be an address only the test
 * uses; a row Stripe returns for any other address is left alone.
 */
export async function deleteStripeCustomers(keys: StripeTestKeys, email: string): Promise<void> {
  for (const account of await connectedAccountIds(keys)) {
    const listed = await stripeFetch(keys, `/customers?email=${encodeURIComponent(email)}`, 'GET', account);
    if (!listed.ok) throw await failure('Stripe list customers', listed);
    const customers = customerListSchema.parse(await listed.json()).data.filter(customer => customer.email === email);
    for (const { id } of customers) {
      const deleted = await stripeFetch(keys, `/customers/${id}`, 'DELETE', account);
      if (!deleted.ok && deleted.status !== NOT_FOUND_STATUS) throw await failure('Stripe delete customer', deleted);
    }
  }
}

/** A Checkout session as Stripe holds it, and the connected account it is on (none: the platform's own). */
type HeldSession = Readonly<{ body: unknown; account?: string }>;

/**
 * Finds the session wherever the app opened it. Until the organisation connects a payment account a sale is on the
 * platform's own account; after that it is on the connected one, and the platform's account answers 404 for it.
 */
async function findCheckoutSession(keys: StripeTestKeys, sessionId: string): Promise<HeldSession> {
  const path = `/checkout/sessions/${sessionId}`;
  const onPlatform = await stripeFetch(keys, path, 'GET');
  if (onPlatform.ok) return { body: await onPlatform.json() };
  if (onPlatform.status !== NOT_FOUND_STATUS) throw await failure('Stripe get session', onPlatform);

  for (const account of await connectedAccountIds(keys)) {
    const onAccount = await stripeFetch(keys, path, 'GET', account);
    if (onAccount.ok) return { body: await onAccount.json(), account };
    if (onAccount.status !== NOT_FOUND_STATUS) throw await failure('Stripe get session', onAccount);
  }
  throw await failure('Stripe get session, on the platform and every connected account', onPlatform);
}

const sessionDetailSchema = z.looseObject({
  id: z.string(),
  amount_total: z.number().int(),
  currency: z.string(),
  customer_email: z.string().nullish(),
});
export type StripeSessionDetail = z.infer<typeof sessionDetailSchema>;

/** `GET /v1/checkout/sessions/{id}`: Stripe's own record of what the shopper would be charged. */
export async function getCheckoutSession(keys: StripeTestKeys, sessionId: string): Promise<StripeSessionDetail> {
  return sessionDetailSchema.parse((await findCheckoutSession(keys, sessionId)).body);
}

/**
 * Expires an open Checkout session at Stripe (`POST /v1/checkout/sessions/{id}/expire`) and returns it as Stripe now
 * holds it. A session that is no longer open (already expired or paid) answers 400: the hold is already ended at
 * Stripe, so the retrieved session is returned instead.
 */
export async function expireCheckoutSession(keys: StripeTestKeys, sessionId: string): Promise<StripeSession> {
  const { account } = await findCheckoutSession(keys, sessionId);
  const expired = await stripeFetch(keys, `/checkout/sessions/${sessionId}/expire`, 'POST', account);
  if (expired.ok) return sessionSchema.parse(await expired.json());
  if (expired.status !== ALREADY_ENDED_STATUS) throw await failure('Stripe expire session', expired);
  return sessionSchema.parse((await findCheckoutSession(keys, sessionId)).body);
}

/** `Stripe-Signature` for `payload`: `t=<seconds>,v1=<HMAC-SHA256 of "t.payload">`, as Stripe's SDKs build it. */
export function stripeSignatureHeader(
  payload: string,
  webhookSecret: string,
  atSeconds = Math.floor(Date.now() / 1000),
): string {
  const signature = createHmac('sha256', webhookSecret).update(`${atSeconds}.${payload}`).digest('hex');
  return `t=${atSeconds},v1=${signature}`;
}

/** Posts a signed event of `type` carrying `session` to the shop's webhook and waits for its 2xx: the order has changed by then. */
async function sendSessionEvent(
  request: APIRequestContext,
  keys: StripeTestKeys,
  type: string,
  session: StripeSession,
): Promise<void> {
  const payload = JSON.stringify({
    id: `evt_pw_${randomUUID().replaceAll('-', '')}`,
    object: 'event',
    type,
    data: { object: session },
  });
  const response = await request.post(`${env.apiUrl}${API_ROUTES.order}/stripe-webhook`, {
    headers: {
      'content-type': 'application/json',
      'stripe-signature': stripeSignatureHeader(payload, keys.webhookSecret),
    },
    data: payload,
  });
  if (!response.ok()) throw new Error(`POST ${API_ROUTES.order}/stripe-webhook → ${response.status()}`);
}

/** Sends a signed `checkout.session.expired` for `session` to the shop's webhook, so the order's hold ends at once. */
export function sendSessionExpiredEvent(
  request: APIRequestContext,
  keys: StripeTestKeys,
  session: StripeSession,
): Promise<void> {
  return sendSessionEvent(request, keys, 'checkout.session.expired', session);
}

/**
 * Confirms an order's payment as Stripe would once the shopper had paid: sends the signed `checkout.session.completed`
 * for the order's Checkout session to the shop's webhook and returns when it answers 2xx, so the order is confirmed
 * before the caller's next step (no polling). The shop trusts the signed event and never calls Stripe back, and it reads
 * only the session's `id`, `metadata` (`bjjeireKind`, `orderId`), `client_reference_id`, `payment_status` and
 * `payment_intent`. The session is therefore Stripe's own record of the open session (so the order's metadata is real),
 * marked complete and paid, with a made-up `payment_intent` id. Stripe's hosted page is never driven. The same
 * session or event may be sent twice: the shop ignores a payment it already handled.
 */
export async function completeCheckoutPayment(
  request: APIRequestContext,
  keys: StripeTestKeys,
  sessionId: string,
): Promise<void> {
  const session = sessionSchema.parse((await findCheckoutSession(keys, sessionId)).body);
  await sendSessionEvent(request, keys, 'checkout.session.completed', {
    ...session,
    status: 'complete',
    payment_status: 'paid',
    payment_intent: `pi_pw_${randomUUID().replaceAll('-', '')}`,
  });
}

/** Ends an unpaid order's hold: expires its session at Stripe, then tells the app, as Stripe would. */
export async function releaseCheckoutHold(
  request: APIRequestContext,
  keys: StripeTestKeys,
  sessionId: string,
): Promise<void> {
  await sendSessionExpiredEvent(request, keys, await expireCheckoutSession(keys, sessionId));
}
