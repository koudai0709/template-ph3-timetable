import type { Course } from "../types.ts";
import { isCourse } from "../w02/api.ts";
import { apiFailure, apiRequest, validationMessages, type ApiError } from "./http.ts";

export type TimetableEntry = {
  id: number;
  status: "pending" | "approved" | "rejected";
  course: Course;
};

type Result<T> =
  | { status: "success"; data: T }
  | { status: "error"; reason: ApiError | "notFound" };

function isEntry(value: unknown): value is TimetableEntry {
  return typeof value === "object" && value !== null &&
    "id" in value && typeof value.id === "number" &&
    "status" in value && (value.status === "pending" || value.status === "approved" || value.status === "rejected") &&
    "course" in value && isCourse(value.course);
}

function dataFrom(body: unknown): unknown {
  return typeof body === "object" && body !== null && "data" in body ? body.data : null;
}

export async function getEntries(): Promise<Result<TimetableEntry[]>> {
  const { status, body } = await apiRequest("/api/me/entries");
  if (status !== 200) return { status: "error", reason: apiFailure(status) };
  const data = dataFrom(body);
  if (Array.isArray(data)) {
    const entries: unknown[] = data;
    if (entries.every(isEntry)) return { status: "success", data: entries };
  }
  return { status: "error", reason: "invalid" };
}

export async function applyForCourse(id: number): Promise<Result<TimetableEntry> | { status: "validation"; messages: string[] }> {
  const { status, body } = await apiRequest("/api/me/entries", "POST", { course_id: id });
  if (status === 422) return { status: "validation", messages: validationMessages(body, "course_id") };
  if (status !== 201) return { status: "error", reason: apiFailure(status) };
  const data = dataFrom(body);
  return isEntry(data) ? { status: "success", data } : { status: "error", reason: "invalid" };
}

export async function cancelEntry(id: number): Promise<Result<null>> {
  const { status } = await apiRequest(`/api/me/entries/${id}`, "DELETE");
  if (status === 204) return { status: "success", data: null };
  return { status: "error", reason: status === 404 ? "notFound" : apiFailure(status) };
}
