export type PaginationQuery = Readonly<{
  page?: number;
  pageSize?: number;
}>;

export type Pagination = Readonly<{
  totalItems: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  nextPageUrl?: string | null;
  previousPageUrl?: string | null;
}>;

export type PaginatedResponse<T> = Readonly<{
  data: readonly T[];
  pagination: Pagination;
}>;
