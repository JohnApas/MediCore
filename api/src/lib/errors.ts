import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function jsonError(c: Context, error: unknown) {
  if (error instanceof ApiError) {
    return c.json(
      { error: { message: error.message, code: error.code ?? "api_error" } },
      error.status as ContentfulStatusCode,
    );
  }
  console.error(error);
  return c.json({ error: { message: "Internal server error", code: "internal" } }, 500);
}