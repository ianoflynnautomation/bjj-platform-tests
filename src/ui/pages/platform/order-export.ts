/** Reading the shop's order export (RFC 4180 CSV) and recognising a shopper's contact details in it or on screen. */

export type ShopperContact = Readonly<{ email: string; phone: string }>;

/** One field and the separator that ends it: a comma, a line break or the end of the file. */
const CSV_FIELD = /("(?:[^"]|"")*"|[^",\r\n]*)(,|\r?\n|$)/g;

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  for (const [, field = '', separator] of text.matchAll(CSV_FIELD)) {
    row.push(field.startsWith('"') ? field.slice(1, -1).replaceAll('""', '"') : field);
    if (separator !== ',') {
      rows.push(row);
      row = [];
    }
  }
  return rows;
}

/** The export's rows for one order, each as one line of text. The number is the first column. */
export function exportedOrderLines(csv: string, number: string): string[] {
  return parseCsv(csv)
    .filter(([first]) => first === number)
    .map(cells => cells.join(','));
}

/**
 * Matches any trace of the contact details, however they are written: any email address or the seeded one's local part,
 * and the phone number after its country code with any spacing, brackets, dots or dashes (so the national form too).
 */
export function contactDetailsPattern({ email, phone }: ShopperContact): RegExp {
  const localPart = email.slice(0, email.indexOf('@')).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const subscriberDigits = phone.replace(/^\+\d+\s+/, '').replace(/\D/g, '');
  return new RegExp(`@|${localPart}|${subscriberDigits.split('').join('[\\s().-]*')}`, 'i');
}
