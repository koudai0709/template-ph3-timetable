export type ApiError = "network" | "server" | "invalid" | "unauthorized" | "csrf";

type ApiResponse = { status: number | null; body: unknown };

let sessionVersion = 0;
const unauthorizedListeners = new Set<() => void>();

export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => { unauthorizedListeners.delete(listener); };
}

export function sessionChanged(): void {
  sessionVersion++;
}

function notifyUnauthorized(status: number, version: number): void {
  if (status === 401 && version === sessionVersion) {
    unauthorizedListeners.forEach((listener) => listener());
  }
}

function readCsrfToken(): string | null {
  const cookie = document.cookie.split("; ").find((entry) => entry.startsWith("XSRF-TOKEN="));
  if (!cookie) return null;
  try {
    return decodeURIComponent(cookie.slice("XSRF-TOKEN=".length)) || null;
  } catch {
    return null;
  }
}

export function apiFailure(status: number | null): ApiError {
  if (status === null) return "network";
  if (status === 401) return "unauthorized";
  if (status === 419) return "csrf";
  return "server";
}

export async function apiRequest(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE" = "GET",
  input?: unknown,
): Promise<ApiResponse> {
  const version = sessionVersion;
  const headers = new Headers({ Accept: "application/json" });
  let response: Response;
  try {
    if (method !== "GET") {
      const csrf = await fetch("/sanctum/csrf-cookie", { credentials: "same-origin", headers });
      if (!csrf.ok) {
        notifyUnauthorized(csrf.status, version);
        return { status: csrf.status, body: null };
      }
      const token = readCsrfToken();
      if (!token) return { status: 419, body: null };
      headers.set("X-XSRF-TOKEN", token);
    }
    if (input !== undefined) headers.set("Content-Type", "application/json");

    response = await fetch(path, {
      method,
      credentials: "same-origin",
      headers,
      body: input === undefined ? undefined : JSON.stringify(input),
    });
  } catch {
    return { status: null, body: null };
  }

  notifyUnauthorized(response.status, version);

  const body: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  return { status: response.status, body };
}

export function validationMessages(body: unknown, field: string): string[] {
  if (typeof body !== "object" || body === null || !("errors" in body)) return [];
  const errors = body.errors;
  if (typeof errors !== "object" || errors === null || Array.isArray(errors)) return [];
  const messages: unknown = new Map<string, unknown>(Object.entries(errors)).get(field);
  if (!Array.isArray(messages)) return [];

  const values: unknown[] = messages;
  return values.filter((message): message is string => typeof message === "string");
}
