import { z } from "zod";

export const MAX_PAGE_LIMIT = 50;

/** `?cursor=<row id>&limit=` — limits above the max are rejected, not clamped. */
export function pageQuerySchema(defaultLimit: number) {
  return z.object({
    cursor: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(MAX_PAGE_LIMIT).default(defaultLimit),
  });
}

/**
 * Rows must be fetched with `limit + 1` and ordered by `(timestamp, id)` descending;
 * the next cursor is the id of the last row kept.
 */
export function toPage<T extends { id: string }>(rows: T[], limit: number) {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}
