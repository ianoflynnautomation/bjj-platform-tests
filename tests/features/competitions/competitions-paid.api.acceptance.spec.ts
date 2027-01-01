// spec: specs/features/competitions.md
// seed: tests/agents/seed.spec.ts
import { test, expect } from './fixtures.api';
import { OWN_COMPETITION_ENTRANT } from './own-competition';
import { requestSignUp } from '@api/features/competitions/competition.service';
import { requestCancelSignUp } from '@api/features/competitions/sign-up.service';
import { expectProblem, featureSwitchedOnGiven, ProblemType } from '@api/support';
import { squash } from '@squash/annotations';

// Refusals around paid and unpaid sign-ups, on a competition the test created.
test.use({ requestAuth: 'none', accountProfile: OWN_COMPETITION_ENTRANT });

test.describe(
  'BJJ Éire competition paid sign-up API acceptance',
  { tag: ['@competitions', '@competitions-on', '@api', '@squash'] },
  () => {
    const givenSwitchedOn = featureSwitchedOnGiven('Competitions');

    test(
      'client should be refused a second sign-up in a division the competitor already holds',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ request, competitor, ownCompetition, signUps }) => {
        const [division] = ownCompetition.divisions;

        const held =
          await test.step('Given a competitor with a paid sign-up in a division of the open competition (setup)', () => {
            givenSwitchedOn();
            return signUps.startPaid(division);
          });

        const response = await test.step('When the competitor asks to sign up for the same division again', () =>
          requestSignUp(request, { competitionId: ownCompetition.id, divisionId: division.id }, competitor));

        await test.step('Then the request is refused as already registered', async () => {
          await expectProblem(response, 409, ProblemType.AlreadyRegistered);
        });

        await test.step('And no second payment page is returned', async () => {
          expect(await response.json()).not.toHaveProperty('checkoutUrl');
          expect((await signUps.own()).map(({ id }) => id)).toEqual([held.registrationId]);
        });
      },
    );

    test(
      'client should be refused a third unpaid sign-up in one competition',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ request, competitor, ownCompetition, signUps }) => {
        const [first, second, third] = ownCompetition.divisions;

        await test.step('Given a competitor holding two unpaid sign-ups in one competition (setup)', async () => {
          givenSwitchedOn();
          await signUps.start(first);
          await signUps.start(second);
        });

        const response = await test.step('When the competitor asks to sign up for a third division of it', () =>
          requestSignUp(request, { competitionId: ownCompetition.id, divisionId: third.id }, competitor));

        await test.step('Then the request is refused as too many unpaid sign-ups', async () => {
          await expectProblem(response, 409, ProblemType.TooManyUnpaid);
        });

        await test.step('And no payment page is returned', async () => {
          expect(await response.json()).not.toHaveProperty('checkoutUrl');
          expect((await signUps.own()).map(signUp => signUp.division?.id)).toEqual([second.id, first.id]);
        });
      },
    );

    test(
      "client should be refused cancelling another competitor's sign-up",
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ request, otherCompetitor, ownCompetition, signUps }) => {
        const signUp =
          await test.step('Given one competitor with a paid sign-up in the open competition (setup)', () => {
            givenSwitchedOn();
            return signUps.startPaid(ownCompetition.divisions[0]);
          });

        await test.step('And a second signed-in competitor (setup)', () => {
          expect(otherCompetitor.token).toBeTruthy();
        });

        const response = await test.step("When the second competitor asks to cancel the first one's sign-up", () =>
          requestCancelSignUp(request, signUp.registrationId, otherCompetitor));

        await test.step('Then the request is refused as forbidden', async () => {
          await expectProblem(response, 403, ProblemType.Forbidden);
        });

        await test.step("And the first competitor's sign-up is still confirmed", async () => {
          expect(await signUps.own()).toEqual([
            expect.objectContaining({ id: signUp.registrationId, status: 'CONFIRMED' }),
          ]);
        });
      },
    );

    test(
      'client should be refused cancelling an unpaid sign-up',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ request, competitor, ownCompetition, signUps }) => {
        const signUp =
          await test.step('Given a competitor holding an unpaid sign-up in the open competition (setup)', () => {
            givenSwitchedOn();
            return signUps.start(ownCompetition.divisions[0]);
          });

        const response = await test.step('When the competitor asks to cancel it', () =>
          requestCancelSignUp(request, signUp.registrationId, competitor));

        await test.step('Then the request is refused as a conflict', async () => {
          await expectProblem(response, 409, ProblemType.Conflict);
        });

        await test.step('And the sign-up is still awaiting payment', async () => {
          expect(await signUps.own()).toEqual([
            expect.objectContaining({ id: signUp.registrationId, status: 'AWAITING_PAYMENT' }),
          ]);
        });
      },
    );
  },
);
