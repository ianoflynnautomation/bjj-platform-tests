// spec: specs/features/competitions.md
// seed: tests/agents/seed.spec.ts
import { test, expect, competitionsTestConfig } from './fixtures';
import { OWN_COMPETITION_ENTRANT } from './own-competition';
import { SEEDED_COACH } from './seeded';
import { readAdminSignUps } from '@api/features/competitions/competition-admin.service';
import { featureSwitchedOnGiven, signInLocalOrganiser } from '@api/support';
import { squash } from '@squash/annotations';

const ACADEMY = 'PW Coach View Academy';
const PHONE = '+353 85 012 3456';
/** Any email address, the phone number however it is spaced, and the date of birth's year however the date is written. */
const PRIVATE_DETAILS = /@|85[\s().-]*0[\s().-]*1[\s().-]*2[\s().-]*3[\s().-]*4[\s().-]*5[\s().-]*6|\b1990\b/;

test.use(competitionsTestConfig);
test.use({
  accountProfile: { ...OWN_COMPETITION_ENTRANT, academy: ACADEMY, phone: PHONE },
  // No seeded competition is at the coach's location, so the test hosts its own there.
  competitionLocationId: SEEDED_COACH.locationId,
});

test.describe(
  'BJJ Éire competition coach UI acceptance',
  { tag: ['@competitions', '@competitions-on', '@ui', '@desktop', '@squash'] },
  () => {
    const givenSwitchedOn = featureSwitchedOnGiven('Competitions');

    test(
      "coach should see sign-ups without athletes' contact details",
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ request, competitor, ownCompetition, signUps, coach: _signedIn, competitionAdminPage }) => {
        const [division] = ownCompetition.divisions;
        const name = `${competitor.displayName} Tester`;

        await test.step('Given competitions are switched on', () => {
          givenSwitchedOn();
        });

        await test.step("And a competition at the coach's location has a paid sign-up with an email, phone and date of birth (setup)", async () => {
          await signUps.startPaid(division);
          // An owner is sent all three, so they are there to be hidden.
          const owner = await signInLocalOrganiser(request);
          expect(await readAdminSignUps(request, owner.authHeaders, ownCompetition.id)).toEqual([
            expect.objectContaining({
              displayName: name,
              email: competitor.email,
              phone: PHONE,
              dateOfBirth: OWN_COMPETITION_ENTRANT.dateOfBirth,
            }),
          ]);
        });

        const csv = await test.step('When `coach@bjjeire.test` reads its sign-ups and their CSV', async () => {
          await competitionAdminPage.openSignUps(ownCompetition.id);
          return competitionAdminPage.downloadSignUps();
        });

        await test.step("Then each sign-up shows the athlete's name, division and academy", async () => {
          await competitionAdminPage.expectOnlySignUp({ name, division: division.label, academy: ACADEMY });
          const [, ...lines] = csv.trim().split('\r\n');
          expect(lines).toEqual([expect.stringContaining(name)]);
          // The file writes the same division with commas: "Gi, Male, Adult, White belt, -76 kg".
          for (const part of division.label.split(' · ')) expect(lines[0]).toContain(part);
          expect(lines[0]).toContain(ACADEMY);
        });

        await test.step('And no email, phone or date of birth appears in the page or the CSV', async () => {
          await competitionAdminPage.expectNowhere(PRIVATE_DETAILS);
          expect(csv).not.toMatch(PRIVATE_DETAILS);
        });

        await test.step('And the competition offers no edit form, cancel, move or refund, and the competitions list offers no create form', async () => {
          await competitionAdminPage.expectNoCompetitionControls();
          await competitionAdminPage.expectListWithoutCreateForm();
        });
      },
    );
  },
);
