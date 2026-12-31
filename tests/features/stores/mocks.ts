import type { Page } from '@playwright/test';
import { problemDetailSchema } from '@api/support';
import { PRODUCTS_ROUTE } from '@ui/pages/stores/stores.constants';
import { mockJsonResponse, parseMockBody } from '@ui/mocks/json-response.mock';
import { productsPageSchema } from '@api/features/stores/products.schemas';

const SERVER_PROBLEM = {
  type: 'urn:bjjeire:internal-error',
  title: 'Internal Server Error',
  status: 500,
  detail: 'The merch catalogue could not be read.',
  instance: '/api/v1/product',
  traceId: '00000000000000000000000000000000',
};

export async function mockProductsServerError(page: Page): Promise<void> {
  const problem = parseMockBody(problemDetailSchema, SERVER_PROBLEM, 'product server problem');
  await page.route(PRODUCTS_ROUTE, route =>
    route.fulfill({ status: problem.status, contentType: 'application/problem+json', body: JSON.stringify(problem) }),
  );
}

const NO_PRODUCTS = {
  data: [],
  pagination: {
    totalItems: 0,
    currentPage: 1,
    pageSize: 100,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
    nextPageUrl: null,
    previousPageUrl: null,
  },
};

export async function mockNoProducts(page: Page): Promise<void> {
  await mockJsonResponse(page, PRODUCTS_ROUTE, parseMockBody(productsPageSchema, NO_PRODUCTS, 'no products'));
}
