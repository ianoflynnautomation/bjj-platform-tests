// spec: specs/features/gym.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';
import { GYM_WAITLIST_MAIL } from '@ui/pages/gym/gym.constants';
import { expectMailReceived } from '@ui/support';
import { gymTestConfig, test } from './fixtures';

test.use(gymTestConfig);

// The class and the booking rules are at a location this test creates, so no other test sees them.
test.describe('Gym booking UI acceptance', { tag: ['@gym', '@ui', '@desktop', '@squash'] }, () => {
  const expectBookingOn = featureSwitchedOnGiven('Booking');

  test.beforeEach(() => {
    expectBookingOn();
  });

  test(
    'member should be moved into a class when a place opens',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ bookingsPage, freedPlace, request }) => {
      await test.step('Given a full class with one member waiting', async () => {
        await bookingsPage.openAs(freedPlace.booked);
        await bookingsPage.book(freedPlace.className);
        await bookingsPage.openAs(freedPlace.waiting);
        await bookingsPage.askForPlace(freedPlace.className);
        // Returns once their bookings say "Waitlist: number 1", so they were waiting before the cancel.
        await bookingsPage.joinWaitlist(freedPlace.className);
      });

      await test.step('When the booked member cancels in time', async () => {
        await bookingsPage.openAs(freedPlace.booked);
        await bookingsPage.cancel(freedPlace.className);
      });

      await test.step('Then the waiting member holds the place', async () => {
        await bookingsPage.expectMovedIntoThePlace(freedPlace.waiting, freedPlace.className);
      });

      await test.step('And they are told', async () => {
        await expectMailReceived(request, {
          to: freedPlace.waitingEmail,
          subject: GYM_WAITLIST_MAIL.subject(freedPlace.className),
          text: GYM_WAITLIST_MAIL.text(freedPlace.className),
        });
      });
    },
  );
});
