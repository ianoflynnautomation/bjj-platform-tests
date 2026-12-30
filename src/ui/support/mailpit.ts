import { expect, type APIRequestContext } from '@playwright/test';
import { z } from 'zod';
import { env, readEnv, TIMEOUTS } from '@shared/config';

// Reads the mail a local or Docker stack sends to Mailpit. It searches and opens only the mail addressed to the
// recipient a test names, so give it an address that test created. It never deletes mail.

const LOCAL_MAILPIT_URL = 'http://localhost:8025';

const searchSchema = z.object({
  messages: z.array(z.object({ ID: z.string(), To: z.array(z.object({ Address: z.string() })).nullish() })),
});
const messageSchema = z.object({ Subject: z.string(), Text: z.string() });

export type Mail = Readonly<{ subject: string; text: string }>;

/** `MAILPIT_URL`, or Mailpit's own port for a local or Docker stack. */
function mailpitUrl(): string {
  const url = readEnv('MAILPIT_URL') ?? (env.profile === 'local' || env.profile === 'docker' ? LOCAL_MAILPIT_URL : '');
  if (url === '') throw new Error(`MAILPIT_URL must be set to read mail on the ${env.profile} profile.`);
  return url.replace(/\/$/, '');
}

async function readJson(request: APIRequestContext, path: string): Promise<unknown> {
  const url = mailpitUrl();
  const response = await request.get(`${url}${path}`, { timeout: TIMEOUTS.action }).catch((error: unknown) => {
    throw new Error(`Mailpit is not reachable at ${url}. Set MAILPIT_URL.`, { cause: error });
  });
  if (!response.ok()) throw new Error(`Mailpit at ${url} answered ${response.status()}. Check MAILPIT_URL.`);
  return response.json() as unknown;
}

async function mailTo(request: APIRequestContext, recipient: string): Promise<Mail[]> {
  const query = encodeURIComponent(`to:"${recipient}"`);
  const found = searchSchema.parse(await readJson(request, `/api/v1/search?query=${query}`));
  const own = found.messages.filter(message =>
    message.To?.some(to => to.Address.toLowerCase() === recipient.toLowerCase()),
  );
  return Promise.all(
    own.map(async message => {
      const body = messageSchema.parse(await readJson(request, `/api/v1/message/${encodeURIComponent(message.ID)}`));
      return { subject: body.Subject, text: body.Text };
    }),
  );
}

/**
 * Waits for a mail to `to` with this subject whose text contains `text`. The app may send it after it answers. A failure
 * prints each subject and whether its text matched, never a body: a mail can hold a one-use sign-in link.
 */
export async function expectMailReceived(
  request: APIRequestContext,
  expected: Readonly<{ to: string; subject: string; text: string }>,
): Promise<void> {
  await expect
    .poll(
      async () =>
        (await mailTo(request, expected.to)).map(mail => ({
          subject: mail.subject,
          hasExpectedText: mail.text.includes(expected.text),
        })),
      {
        message: `No "${expected.subject}" mail with the expected text to ${expected.to} in Mailpit (MAILPIT_URL)`,
        timeout: TIMEOUTS.action,
      },
    )
    .toContainEqual({ subject: expected.subject, hasExpectedText: true });
}
