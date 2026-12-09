import { ConfigError } from './config-errors';
import './env';
import { readEnv } from './process-env';

/** Stripe keys for `@stripe-paid` specs. Never log, attach or print either value. */
export type StripeTestKeys = Readonly<{ secretKey: string; webhookSecret: string }>;

const TEST_KEY_PREFIXES = ['sk_test_', 'rk_test_'] as const;
const WEBHOOK_SECRET_PREFIX = 'whsec_';

/**
 * The stack's Stripe test secret key (`STRIPE_TEST_SECRET_KEY`) and webhook secret (`STRIPE_TEST_WEBHOOK_SECRET`), or
 * `undefined` unless both are set. A key that is not a test key is refused by name, never by value, so a live key can
 * never pay.
 */
export function stripeTestKeys(): StripeTestKeys | undefined {
  const secretKey = readEnv('STRIPE_TEST_SECRET_KEY');
  const webhookSecret = readEnv('STRIPE_TEST_WEBHOOK_SECRET');
  if (secretKey === undefined || webhookSecret === undefined) return undefined;
  if (!TEST_KEY_PREFIXES.some(prefix => secretKey.startsWith(prefix))) {
    throw new ConfigError(
      'STRIPE_TEST_SECRET_KEY must be a Stripe test key (sk_test_ or rk_test_). The value is not shown.',
    );
  }
  if (!webhookSecret.startsWith(WEBHOOK_SECRET_PREFIX)) {
    throw new ConfigError(
      'STRIPE_TEST_WEBHOOK_SECRET must be a Stripe webhook secret (whsec_). The value is not shown.',
    );
  }
  return { secretKey, webhookSecret };
}

/** The keys, or a failure that names the variables, for a fixture that cannot run without them. */
export function requireStripeTestKeys(): StripeTestKeys {
  const keys = stripeTestKeys();
  if (keys === undefined) {
    throw new ConfigError(
      'STRIPE_TEST_SECRET_KEY and STRIPE_TEST_WEBHOOK_SECRET must both be set for @stripe-paid specs.',
    );
  }
  return keys;
}
