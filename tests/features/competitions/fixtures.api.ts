import { test as core } from '@api/fixtures';
import { withLocalAccount, type LocalAccount } from '@api/support';
import { OWN_COMPETITION_ENTRANT, withOwnCompetition, type OwnCompetition } from './own-competition';
import { useSignUps, type SignUps } from './sign-ups';

export type CompetitionsApiFixtures = {
  /**
   * Thin alias of the shared `account` fixture (`@api/fixtures`), so the competitions specs keep their wording: a fresh
   * account the test owns, signed in through the stack's local route, with `accountProfile` saved, deleted after the test
   * (rule 5 of the data policy). Creates no sign-up.
   */
  competitor: LocalAccount;
  /** A second signed-in competitor, for access checks. */
  otherCompetitor: LocalAccount;
  /** A published competition the test made, open for sign-up; cancelled afterwards, which refunds its paid sign-ups. */
  ownCompetition: OwnCompetition;
  /** For `@stripe-paid` specs: the competitor's sign-ups on `ownCompetition`, paid at Stripe. */
  signUps: SignUps;
};

/** The competitions API chain: `@api/fixtures` plus the `competitor` alias. Competitions API specs that need a competitor import this. */
export const test = core.extend<CompetitionsApiFixtures>({
  competitor: ({ account }, use) => use(account),
  otherCompetitor: ({ playwright }, use) => withLocalAccount(playwright, OWN_COMPETITION_ENTRANT, use),
  // After `competitor`, so the competition is cancelled before the account is deleted (an active sign-up blocks that).
  ownCompetition: ({ playwright, competitor: _competitor }, use) => withOwnCompetition(playwright, use),
  signUps: ({ playwright, ownCompetition, competitor }, use) =>
    useSignUps(playwright, ownCompetition, competitor, signUps => use(signUps)),
});

export { expect } from '@api/fixtures';
