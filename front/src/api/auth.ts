import { apiFailure, apiRequest, validationMessages, type ApiError } from "./http.ts";

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  is_admin: boolean;
};

type UserResult =
  | { ok: true; user: AuthUser }
  | { ok: false; reason: ApiError };

function readUser(status: number | null, body: unknown): UserResult {
  if (status !== 200) return { ok: false, reason: apiFailure(status) };
  if (typeof body !== "object" || body === null ||
      !("id" in body) || typeof body.id !== "number" ||
      !("name" in body) || typeof body.name !== "string" ||
      !("email" in body) || typeof body.email !== "string" ||
      !("is_admin" in body) || typeof body.is_admin !== "boolean") {
    return { ok: false, reason: "invalid" };
  }
  return { ok: true, user: { id: body.id, name: body.name, email: body.email, is_admin: body.is_admin } };
}

export async function getUser(): Promise<UserResult> {
  const { status, body } = await apiRequest("/api/user");
  return readUser(status, body);
}

export async function logIn(email: string, password: string): Promise<
  UserResult
  | { ok: false; reason: "validation"; email: string[]; password: string[] }
  | { ok: false; reason: "rateLimited" }
> {
  const { status, body } = await apiRequest("/api/login", "POST", { email, password });
  if (status === 429) return { ok: false, reason: "rateLimited" };
  if (status === 422) {
    return { ok: false, reason: "validation", email: validationMessages(body, "email"), password: validationMessages(body, "password") };
  }
  return readUser(status, body);
}

export async function logOut(): Promise<{ ok: true } | { ok: false; reason: ApiError }> {
  const { status } = await apiRequest("/api/logout", "POST");
  return status === 204 ? { ok: true } : { ok: false, reason: apiFailure(status) };
}
