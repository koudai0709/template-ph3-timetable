import type { Course } from "../types.ts";
import { isCourse } from "../w02/api.ts";

type Review = {
  id: number;
  body: string;
  author: string;
  created_at: string;
};

export type CourseDetail = Course & {
  tags: string[];
  reviews: Review[];
};

export type CourseLoadError = "network" | "server" | "invalid" | "notFound";

type Result<T> =
  | { status: "success"; data: T }
  | { status: "error"; reason: CourseLoadError };

function isReview(value: unknown): value is Review {
  return (
    typeof value === "object" && value !== null && !Array.isArray(value) &&
    "id" in value && typeof value.id === "number" &&
    "body" in value && typeof value.body === "string" &&
    "author" in value && typeof value.author === "string" &&
    "created_at" in value && typeof value.created_at === "string"
  );
}

function isArrayOf<T>(value: unknown, isItem: (item: unknown) => item is T): value is T[] {
  if (!Array.isArray(value)) {
    return false;
  }

  const items: unknown[] = value;
  return items.every(isItem);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isCourseDetail(value: unknown): value is CourseDetail {
  return (
    isCourse(value) &&
    "tags" in value && isArrayOf(value.tags, isString) &&
    "reviews" in value && isArrayOf(value.reviews, isReview)
  );
}

async function getData<T>(
  url: string,
  isData: (value: unknown) => value is T,
  distinguishNotFound = false,
): Promise<Result<T>> {
  let response: Response;
  try {
    response = await fetch(url, { headers: { Accept: "application/json" } });
  } catch {
    return { status: "error", reason: "network" };
  }

  if (distinguishNotFound && response.status === 404) {
    return { status: "error", reason: "notFound" };
  }

  if (!response.ok) {
    return { status: "error", reason: "server" };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { status: "error", reason: "invalid" };
  }

  if (typeof body !== "object" || body === null || !("data" in body) || !isData(body.data)) {
    return { status: "error", reason: "invalid" };
  }

  return { status: "success", data: body.data };
}

export function getCourses(): Promise<Result<Course[]>> {
  return getData("/api/courses", (value) => isArrayOf(value, isCourse));
}

export function getCourseDetail(id: number): Promise<Result<CourseDetail>> {
  return getData(`/api/courses/${id}`, isCourseDetail, true);
}

export type CourseWriteInput = {
  code: string;
  name: string;
  teacher: string | null;
  day: number | null;
  period: number | null;
  room: string;
  credits: number | null;
  required: boolean;
};

export const courseFields: (keyof CourseWriteInput)[] = [
  "code", "name", "teacher", "day", "period", "room", "credits", "required",
];

export type CourseFieldErrors = Partial<Record<keyof CourseWriteInput, string[]>>;

type WriteResult = Result<Course> | { status: "validation"; errors: CourseFieldErrors };

function readFieldErrors(body: unknown): CourseFieldErrors | null {
  if (typeof body !== "object" || body === null || !("errors" in body)) {
    return null;
  }

  const errors = body.errors;
  if (typeof errors !== "object" || errors === null || Array.isArray(errors)) {
    return null;
  }

  const entries = new Map<string, unknown>(Object.entries(errors));
  const fieldErrors: CourseFieldErrors = {};
  for (const field of courseFields) {
    const messages = entries.get(field);
    if (isArrayOf(messages, isString) && messages.length > 0) {
      fieldErrors[field] = messages;
    }
  }
  return Object.keys(fieldErrors).length > 0 ? fieldErrors : null;
}

async function writeCourse(
  url: string,
  method: "POST" | "PATCH",
  input: Partial<CourseWriteInput>,
): Promise<WriteResult> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    return { status: "error", reason: "network" };
  }

  if (response.status === 404) {
    return { status: "error", reason: "notFound" };
  }
  if (!response.ok && response.status !== 422) {
    return { status: "error", reason: "server" };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { status: "error", reason: "invalid" };
  }

  if (response.status === 422) {
    const errors = readFieldErrors(body);
    return errors ? { status: "validation", errors } : { status: "error", reason: "invalid" };
  }

  if (typeof body !== "object" || body === null || !("data" in body) || !isCourse(body.data)) {
    return { status: "error", reason: "invalid" };
  }
  return { status: "success", data: body.data };
}

export function createCourse(input: CourseWriteInput): Promise<WriteResult> {
  return writeCourse("/api/courses", "POST", input);
}

export function updateCourse(id: number, input: Partial<CourseWriteInput>): Promise<WriteResult> {
  return writeCourse(`/api/courses/${id}`, "PATCH", input);
}
