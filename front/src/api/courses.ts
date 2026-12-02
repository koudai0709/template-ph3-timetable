import type { Course } from "../types.ts";
import { isCourse } from "../w02/api.ts";
import { apiFailure, apiRequest, validationMessages, type ApiError } from "./http.ts";

export type Review = {
  id: number;
  body: string;
  author: string;
  created_at: string;
};

export type ReviewUnavailableReason = "guest" | "not_approved" | "already_reviewed";

export type CourseDetail = Course & {
  tags: string[];
  reviews: Review[];
  can_review: boolean;
  review_unavailable_reason: ReviewUnavailableReason | null;
};

export type CourseLoadError = ApiError | "notFound";

type Result<T> =
  | { status: "success"; data: T }
  | { status: "error"; reason: CourseLoadError };

function isReview(value: unknown): value is Review {
  return (
    typeof value === "object" && value !== null && !Array.isArray(value) &&
    "id" in value && typeof value.id === "number" && Number.isSafeInteger(value.id) && value.id > 0 &&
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
    "reviews" in value && isArrayOf(value.reviews, isReview) &&
    "can_review" in value && "review_unavailable_reason" in value &&
    (value.can_review === true
      ? value.review_unavailable_reason === null
      : value.can_review === false && (
        value.review_unavailable_reason === "guest" ||
        value.review_unavailable_reason === "not_approved" ||
        value.review_unavailable_reason === "already_reviewed"
      ))
  );
}

async function getData<T>(
  url: string,
  isData: (value: unknown) => value is T,
  distinguishNotFound = false,
): Promise<Result<T>> {
  const { status, body } = await apiRequest(url);
  if (distinguishNotFound && status === 404) {
    return { status: "error", reason: "notFound" };
  }

  if (status === null || status < 200 || status >= 300) {
    return { status: "error", reason: apiFailure(status) };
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

export async function postReview(id: number, text: string): Promise<
  Result<Review> | { status: "validation"; messages: string[] } | { status: "forbidden" }
> {
  const { status, body } = await apiRequest(`/api/courses/${id}/reviews`, "POST", { body: text });
  if (status === 422) return { status: "validation", messages: validationMessages(body, "body") };
  if (status === 403) return { status: "forbidden" };
  if (status === 404) return { status: "error", reason: "notFound" };
  if (status !== 201) return { status: "error", reason: apiFailure(status) };
  if (typeof body !== "object" || body === null || !("data" in body) || !isReview(body.data)) {
    return { status: "error", reason: "invalid" };
  }
  return { status: "success", data: body.data };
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
  const { status, body } = await apiRequest(url, method, input);
  if (status === 404) {
    return { status: "error", reason: "notFound" };
  }
  if (status === 422) {
    const errors = readFieldErrors(body);
    return errors ? { status: "validation", errors } : { status: "error", reason: "invalid" };
  }
  if (status === null || status < 200 || status >= 300) {
    return { status: "error", reason: apiFailure(status) };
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
