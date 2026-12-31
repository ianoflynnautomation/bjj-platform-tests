type ListPage<T> = Readonly<{ data: readonly T[]; pagination: Readonly<{ hasNextPage: boolean }> }>;

/**
 * Every row of a paged list, read page by page. For admin lists that only grow: their records cannot be deleted, so on a
 * long-lived stack the row a test needs is not on the first page.
 */
export async function readAllPages<T>(readPage: (page: number) => Promise<ListPage<T>>): Promise<readonly T[]> {
  const rows: T[] = [];
  for (let page = 1, hasNextPage = true; hasNextPage; page += 1) {
    const body = await readPage(page);
    rows.push(...body.data);
    hasNextPage = body.pagination.hasNextPage;
  }
  return rows;
}
