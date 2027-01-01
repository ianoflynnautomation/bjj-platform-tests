// spec: specs/features/competitions.md
// seed: tests/agents/seed.spec.ts
import { test, expect, competitionsTestConfig } from './fixtures';
import { OWN_COMPETITION_ENTRANT } from './own-competition';
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';

// Further paid sign-up journeys, each on a competition the test created. Stripe's page is never driven.
test.use(competitionsTestConfig);
test.use({ accountProfile: OWN_COMPETITION_ENTRANT });

test.describe(
  'BJJ Éire competition paid sign-up changes UI acceptance',
  { tag: ['@competitions', '@competitions-on', '@ui', '@desktop', '@squash'] },
  () => {
    const givenSwitchedOn = featureSwitchedOnGiven('Competitions');

    test(
      'competitor should sign up separately for a gi and a no-gi division',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({
        competitor,
        competitorSignInPage,
        ownCompetition,
        competitionPage,
        signUpPage,
        mySignUpsPage,
        signUps,
      }) => {
        const [gi, noGi] = ownCompetition.divisions;
        const signUpAndPay = async (division: string) => {
          await competitionPage.goTo(ownCompetition.slug);
          await competitionPage.chooseSignUp();
          const leftForStripe = signUps.nextStripeAddress();
          await signUpPage.signUpFor(division);
          await leftForStripe;
          const signUp = signUps.lastStarted();
          return { ...signUp, payment: await signUps.pay(signUp) };
        };

        await test.step('Given a signed-in competitor with their details saved (setup)', async () => {
          givenSwitchedOn();
          await competitorSignInPage.startSignedIn(competitor.session);
        });

        const first =
          await test.step('When the competitor signs up and pays for a gi division of the open competition', () =>
            signUpAndPay(gi.label));

        const second = await test.step('And signs up and pays for a no-gi division of it', () =>
          signUpAndPay(noGi.label));

        await test.step('Then each sign-up has its own payment page and its own fee', () => {
          expect(second.sessionId).not.toBe(first.sessionId);
          expect([first.payment.amountCents, second.payment.amountCents]).toEqual([
            ownCompetition.feeCents,
            ownCompetition.feeCents,
          ]);
        });

        await test.step('And "My sign-ups" lists both as confirmed, each with the fee', async () => {
          await mySignUpsPage.goTo();
          for (const { label } of [gi, noGi]) {
            await mySignUpsPage.expectConfirmed({
              competition: ownCompetition.name,
              division: label,
              fee: ownCompetition.fee,
            });
          }
        });

        await test.step("And the competitor's name is in both divisions' public competitor lists", async () => {
          await competitionPage.goTo(ownCompetition.slug);
          for (const { label } of [gi, noGi]) {
            await competitionPage.expectCompetitors(`${label} (1 competitor)`, [
              { name: `${competitor.displayName} Tester`, team: 'No academy' },
            ]);
          }
        });
      },
    );

    test.describe('with one place', () => {
      test.use({ competitionPlaces: 1 });

      test(
        'competitor should be told the competition is full and not be charged when it has reached its limit',
        {
          tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
          annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
        },
        async ({
          competitor,
          competitorSignInPage,
          ownCompetition,
          competitionPage,
          signUpPage,
          mySignUpsPage,
          signUps: _signUps,
          rivalTakesPlace,
        }) => {
          await test.step('Given a signed-in competitor ready to continue to payment for a competition with one place left (setup)', async () => {
            givenSwitchedOn();
            await competitorSignInPage.startSignedIn(competitor.session);
            await competitionPage.goTo(ownCompetition.slug);
            await competitionPage.chooseSignUp();
            await signUpPage.fillIn(ownCompetition.divisions[0].label);
          });

          await test.step('And another competitor takes that place (setup)', async () => {
            await rivalTakesPlace();
          });

          await test.step('When the competitor continues to payment', async () => {
            await signUpPage.submit();
          });

          await test.step('Then they are told the competition is full and they have not been charged', async () => {
            await signUpPage.expectToldCompetitionIsFull();
          });

          await test.step('And "My sign-ups" lists nothing', async () => {
            await mySignUpsPage.goTo();
            await mySignUpsPage.expectEmpty();
          });
        },
      );
    });

    test(
      'competitor should be warned that no refund is due before cancelling after registration closes',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ competitor, competitorSignInPage, ownCompetition, competitionPage, mySignUpsPage, signUps }) => {
        const [division] = ownCompetition.divisions;

        const { payment } =
          await test.step('Given a competitor with a paid sign-up in a competition whose registration has closed (setup)', async () => {
            givenSwitchedOn();
            await competitorSignInPage.startSignedIn(competitor.session);
            const paid = await signUps.startPaid(division);
            await ownCompetition.closeRegistration();
            // Listed first, so the empty list at the end means they left it.
            await competitionPage.goTo(ownCompetition.slug);
            await competitionPage.expectCompetitorTotal(1);
            return paid;
          });

        await test.step('When the competitor asks to cancel it', async () => {
          await mySignUpsPage.goTo();
          await mySignUpsPage.chooseCancel(division.label);
        });

        await test.step('Then they are warned that no refund is due before they confirm', async () => {
          await mySignUpsPage.expectNoRefundWarning(division.label);
        });

        await test.step('And after confirming, the sign-up shows as cancelled with no refund', async () => {
          await mySignUpsPage.confirmCancel(division.label);
          await mySignUpsPage.expectCancelledWithoutRefund(division.label);
        });

        await test.step('And Stripe holds no refund for that payment', async () => {
          expect(await signUps.refundsAtStripe(payment)).toEqual([]);
        });

        await test.step("And the competitor's name is no longer in the public competitor list", async () => {
          await competitionPage.goTo(ownCompetition.slug);
          await competitionPage.expectNoCompetitors();
        });
      },
    );

    test(
      'competitor should move to another division at no extra charge while registration is open',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ competitor, competitorSignInPage, ownCompetition, competitionPage, mySignUpsPage, signUps }) => {
        const [from, , to] = ownCompetition.divisions;

        await test.step('Given a competitor with a paid sign-up in a division of the open competition (setup)', async () => {
          givenSwitchedOn();
          await competitorSignInPage.startSignedIn(competitor.session);
          await signUps.startPaid(from);
        });

        await test.step('When the competitor moves it to another division they may enter', async () => {
          await mySignUpsPage.goTo();
          await mySignUpsPage.moveToDivision(from.label, to.label);
        });

        await test.step('Then they are told it was moved at no extra charge', async () => {
          await mySignUpsPage.expectMovedAtNoCharge();
        });

        await test.step('And "My sign-ups" lists only the new division, confirmed, at the fee already paid', async () => {
          await mySignUpsPage.goTo();
          await mySignUpsPage.expectSignUpTotal(1);
          await mySignUpsPage.expectConfirmed({
            competition: ownCompetition.name,
            division: to.label,
            fee: ownCompetition.fee,
          });
        });

        await test.step("And the competitor's name is in the new division's public competitor list only", async () => {
          await competitionPage.goTo(ownCompetition.slug);
          await competitionPage.expectCompetitors(`${to.label} (1 competitor)`, [
            { name: `${competitor.displayName} Tester`, team: 'No academy' },
          ]);
          await competitionPage.expectCompetitorTotal(1);
        });
      },
    );
  },
);
