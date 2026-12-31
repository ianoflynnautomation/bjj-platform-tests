/** What the organiser's order list shows for one order: its status badge, refund and tracking notes, and whether it offers "Mark dispatched". */
export type AdminOrderRow = Readonly<{
  status: string;
  refundNote: string | null;
  trackingNote: string | null;
  offersMarkDispatched: boolean;
  offersRetryRefund: boolean;
}>;

/** What the organiser needs from the list to send an order: what was bought, what it cost, who for and where. */
export type AdminOrderDetails = Readonly<{
  item: string;
  total: string;
  name: string;
  email: string;
  address: string;
}>;

/** What a best seller's row shows: each size it sold with units and money, then the row's own units and money. */
export type BestSeller = Readonly<{ sizes: readonly string[]; units: number; money: string }>;

/** How a page's tabs sit on the screen: every tab's name, the ones not wholly on it, and how far the page scrolls sideways. */
export type TabFit = Readonly<{ names: string[]; offScreen: string[]; sidewaysScroll: number }>;

/** A file the organiser downloaded: the name it is saved under and its text. */
export type DownloadedFile = Readonly<{ name: string; text: string }>;

/** One size of one product in the dashboard's stock table: what is left to sell and, when asked, its status badge. */
export type DashboardStockExpectation = Readonly<{ product: string; size: string; left: number; status?: string }>;

/** What the organiser fills in to add a product, as the form names it. */
export type ProductToAdd = Readonly<{
  slug: string;
  name: string;
  location: string;
  kind: string;
  price: string;
  description: string;
  /** Stock per size sold, for example `{ M: 5 }`. */
  stock: Readonly<Record<string, number>>;
}>;
