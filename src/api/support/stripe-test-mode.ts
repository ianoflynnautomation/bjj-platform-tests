import { createHmac, randomUUID } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';
import { env, type StripeTestKeys } from '@shared/config';
import { API_ROUTES } from './routes';

// Stripe test mode for `@stripe-paid` specs. The suite never drives Stripe's hosted page: it starts payment as a shopper
// would, stops at the navigation to `checkout.stripe.com`, and ends a hold the way Stripe would, by expiring the session
// at Stripe and sending the signed `checkout.session.expired` event to the app's webhook. Nothing here may log, attach
// or put in an error message a key, a secret or a Stripe response body that could echo one.

const STRIPE_API = 'https://api.stripe.com/v1';
const SESSION_ID = /cs_test_[A-Za-z0-9]+/;
const ALREADY_ENDED_STATUS = 400;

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

function stripeFetch(keys: StripeTestKeys, path: string, method: 'GET' | 'POST'): Promise<Response> {
  return fetch(`${STRIPE_API}${path}`, { method, headers: { authorization: `Bearer ${keys.secretKey}` } });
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
  const response = await stripeFetch(keys, `/checkout/sessions/${sessionId}`, 'GET');
  if (!response.ok) throw await failure('Stripe get session', response);
  return sessionDetailSchema.parse(await response.json());
}

/**
 * Expires an open Checkout session at Stripe (`POST /v1/checkout/sessions/{id}/expire`) and returns it as Stripe now
 * holds it. A session that is no longer open (already expired or paid) answers 400: the hold is already ended at
 * Stripe, so the retrieved session is returned instead.
 */
export async function expireCheckoutSession(keys: StripeTestKeys, sessionId: string): Promise<StripeSession> {
  const expired = await stripeFetch(keys, `/checkout/sessions/${sessionId}/expire`, 'POST');
  if (expired.ok) return sessionSchema.parse(await expired.json());
  if (expired.status !== ALREADY_ENDED_STATUS) throw await failure('Stripe expire session', expired);
  const current = await stripeFetch(keys, `/checkout/sessions/${sessionId}`, 'GET');
  if (!current.ok) throw await failure('Stripe get session', current);
  return sessionSchema.parse(await current.json());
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

/** Sends a signed `checkout.session.expired` for `session` to the shop's webhook, so the order's hold ends at once. */
export async function sendSessionExpiredEvent(
  request: APIRequestContext,
  keys: StripeTestKeys,
  session: StripeSession,
): Promise<void> {
  const payload = JSON.stringify({
    id: `evt_pw_${randomUUID().replaceAll('-', '')}`,
    object: 'event',
    type: 'checkout.session.expired',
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

/** Ends an unpaid order's hold: expires its session at Stripe, then tells the app, as Stripe would. */
export async function releaseCheckoutHold(
  request: APIRequestContext,
  keys: StripeTestKeys,
  sessionId: string,
): Promise<void> {
  await sendSessionExpiredEvent(request, keys, await expireCheckoutSession(keys, sessionId));
}
