/** Pagination helpers shared by list endpoints. */
export interface PageQuery {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string; // e.g. "createdAt" or "-createdAt"
  branch?: string;
  [key: string]: unknown;
}

export interface PageResult<T> {
  items: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export const MAX_LIMIT = 100;

export function getPagination(query: PageQuery) {
  const page = Math.max(1, Number(query?.page) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number(query?.limit) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

export function paged<T>(items: T[], total: number, page: number, limit: number): PageResult<T> {
  return { items, meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}

/** Parses "field" / "-field" into a mongoose sort object. Only whitelisted fields are allowed. */
export function getSort(query: PageQuery, allowed: string[], fallback: Record<string, 1 | -1> = { createdAt: -1 }) {
  const raw = (query?.sort as string) || '';
  if (!raw) return fallback;
  const dir = raw.startsWith('-') ? -1 : 1;
  const field = raw.replace(/^-/, '');
  if (!allowed.includes(field)) return fallback;
  return { [field]: dir } as Record<string, 1 | -1>;
}

/** Escapes user input for safe use inside a RegExp. */
export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Builds a case-insensitive OR search filter across allowed string fields. */
export function searchFilter(search: string | undefined, fields: string[]) {
  const q = (search || '').trim();
  if (!q) return {};
  const rx = new RegExp(escapeRegex(q), 'i');
  return { $or: fields.map((f) => ({ [f]: rx })) };
}
