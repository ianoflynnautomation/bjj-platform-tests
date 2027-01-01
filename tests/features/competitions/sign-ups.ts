import {
  checkoutSessionIdOf,
  expectSchema,
  getCheckoutSession,
  listStripeRefunds,
  newLocalApiContext,
  payCheckoutSession,
  releaseCheckoutHold,
  type LocalAccount,
  type StripeTestPayment,
} from '@api/support';
import { requestSignUp } from '@api/features/competitions/competition.service';
import { getOwnSignUps, signUpCheckoutSchema, type OwnSignUp } from '@api/features/competitions/sign-up.service';
import { requireStripeTestKeys } from '@shared/config';
import type { OwnCompetition, OwnDivision } from './own-competition';

type PlaywrightApi = Parameters<typeof newLocalApiContext>[0];

/** A sign-up that was started, and its Stripe Checkout session. */
export type StartedSignUp = Readonly<{ registrationId: string; sessionId: string }>;

export type SignUps = {
  /** The competitor signs up for a division of the test's competition through the API and leaves it unpaid. */
  start: (division: OwnDivision) => Promise<StartedSignUp>;
  /** Stripe takes a real test payment for the sign-up and tells the app. */
  pay: (signUp: StartedSignUp) => Promise<StripeTestPayment>;
  /** `start`, then `pay`. */
  startPaid: (division: OwnDivision) => Promise<StartedSignUp & Readonly<{ payment: StripeTestPayment }>>;
  /** The competitor's own sign-ups, as the app has them. */
  own: () => Promise<OwnSignUp[]>;
  /** The refunds Stripe holds for a payment. */
  refundsAtStripe: (payment: StripeTestPayment) => ReturnType<typeof listStripeRefunds>;
  /** Where Stripe sends the competitor after paying, or after leaving without paying: path and query. */
  returnAddress: (signUp: StartedSignUp, outcome: 'paid' | 'left') => Promise<string>;
};

/**
 * The `signUps` fixture body for `@stripe-paid` specs: sign-ups by `competitor` on the test's own competition. In teardown
 * each Stripe session is expired; `ownCompetition` then refunds the paid ones, and only after that is the account deleted.
 */
export async function useSignUps(
  playwright: PlaywrightApi,
  competition: OwnCompetition,
  competitor: LocalAccount,
  use: (signUps: SignUps, track: (signUp: StartedSignUp) => void) => Promise<void>,
): Promise<void> {
  const keys = requireStripeTestKeys();
  const api = await newLocalApiContext(playwright);
  const started: StartedSignUp[] = [];

  const start = async (division: OwnDivision): Promise<StartedSignUp> => {
    const response = await requestSignUp(api, { competitionId: competition.id, divisionId: division.id }, competitor);
    if (!response.ok()) throw new Error(`POST sign-up → ${response.status()}\n${await response.text()}`);
    const { registrationId, checkoutUrl } = expectSchema(signUpCheckoutSchema, await response.json());
    const signUp = { registrationId, sessionId: checkoutSessionIdOf(checkoutUrl) };
    started.push(signUp);
    return signUp;
  };
  const pay = ({ sessionId }: StartedSignUp): Promise<StripeTestPayment> => payCheckoutSession(api, keys, sessionId);

  try {
    await use(
      {
        start,
        pay,
        startPaid: async division => {
          const signUp = await start(division);
          return { ...signUp, payment: await pay(signUp) };
        },
        own: () => getOwnSignUps(api, competitor),
        refundsAtStripe: payment => listStripeRefunds(keys, payment),
        returnAddress: async ({ sessionId }, outcome) => {
          const session = await getCheckoutSession(keys, sessionId);
          const address = outcome === 'paid' ? session.success_url : session.cancel_url;
          if (!address) throw new Error(`The Stripe session has no return address for "${outcome}".`);
          const { pathname, search } = new URL(address.replace('{CHECKOUT_SESSION_ID}', sessionId));
          return `${pathname}${search}`;
        },
      },
      signUp => void started.push(signUp),
    );
  } finally {
    try {
      // The app ignores an expired session for a sign-up that was paid.
      for (const { sessionId } of started) await releaseCheckoutHold(api, keys, sessionId);
    } finally {
      await api.dispose();
    }
  }
}
