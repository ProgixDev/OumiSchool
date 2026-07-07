export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function parsePagination(
  query: Record<string, unknown>,
  defaultLimit = 20,
): PaginationParams {
  const page = Math.max(1, parseInt(String(query.page ?? 1), 10) || 1);
  const limit = Math.min(
    100,
    Math.max(
      1,
      parseInt(String(query.limit ?? defaultLimit), 10) || defaultLimit,
    ),
  );
  return { page, limit };
}

export function paginateArray<T>(
  items: T[],
  params: PaginationParams,
): PaginatedResult<T> {
  const total = items.length;
  const totalPages = Math.ceil(total / params.limit);
  const start = (params.page - 1) * params.limit;
  const data = items.slice(start, start + params.limit);
  return { data, total, page: params.page, limit: params.limit, totalPages };
}
