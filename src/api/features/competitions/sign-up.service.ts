import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z } from 'zod';
import { API_ROUTES, expectSchema, resourcePath } from '@api/support';

// Sign-ups a test makes on a competition it created. The pulled contract has no registration schema, so these are the
// fields a test reads, hand-written from the app's `RegistrationCheckoutDto` and `RegistrationDto`.

type Auth = Readonly<{ authHeaders: Readonly<Record<string, string>> }>;

export const signUpCheckoutSchema = z.looseObject({ registrationId: z.string(), checkoutUrl: z.string() });

const ownSignUpSchema = z.looseObject({
  id: z.string(),
  competitionId: z.string(),
  division: z.looseObject({ id: z.string() }).nullish(),
  status: z.enum(['AWAITING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED']),
  amountCents: z.number().int(),
});
export type OwnSignUp = z.infer<typeof ownSignUpSchema>;

/** `GET /registration/me`: the competitor's own sign-ups, newest first. */
export async function getOwnSignUps(request: APIRequestContext, competitor: Auth): Promise<OwnSignUp[]> {
  const response = await request.get(API_ROUTES.registrationMe, { headers: competitor.authHeaders });
  if (!response.ok()) throw new Error(`GET ${API_ROUTES.registrationMe} → ${response.status()}`);
  return expectSchema(z.array(ownSignUpSchema), await response.json());
}

/** `POST /registration/{id}/cancel`, unchecked. Only for a sign-up the test made on its own competition. */
export function requestCancelSignUp(
  request: APIRequestContext,
  registrationId: string,
  competitor: Auth,
): Promise<APIResponse> {
  return request.post(`${resourcePath(API_ROUTES.registrations, registrationId)}/cancel`, {
    headers: competitor.authHeaders,
  });
}
