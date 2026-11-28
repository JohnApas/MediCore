export type ApiErrorBody = {
  error: { message: string; code: string };
};

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

type ApiEnvelope<T> = { data: T };

export async function apiRequest<T>(
  path: string,
  init?: RequestInit & { json?: unknown },
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.json !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiEnvelope<T>
    | ApiErrorBody
    | { success?: false; error?: { issues?: { message: string }[] } }
    | null;

  if (!response.ok) {
    if (!payload) {
      const offlineHint =
        response.status >= 500
          ? "Could not reach the API. For local development, run `npm run dev:api` (port 3000) alongside `npm run dev`."
          : "Request failed";
      throw new ApiClientError(response.status, "unavailable", offlineHint);
    }

    if ("error" in payload && payload.error && "issues" in payload.error) {
      const first = payload.error.issues?.[0]?.message ?? "Validation failed";
      throw new ApiClientError(response.status, "validation", first);
    }

    const err =
      payload && "error" in payload && payload.error && "message" in payload.error
        ? payload.error
        : { message: "Request failed", code: "unknown" };
    throw new ApiClientError(response.status, err.code ?? "unknown", err.message);
  }

  if (!payload || !("data" in payload)) {
    throw new ApiClientError(response.status, "invalid_response", "Invalid API response");
  }

  return payload.data;
}