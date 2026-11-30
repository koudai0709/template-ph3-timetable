import type { CourseLoadError } from "../api/courses.ts";

export type LoadState<T> =
  | { status: "loading" }
  | { status: "error"; reason: CourseLoadError }
  | { status: "success"; data: T };

export const errorMessages: Record<CourseLoadError, string> = {
  network: "通信できませんでした",
  server: "授業を読み込めませんでした",
  invalid: "授業のデータに不備があります",
  notFound: "授業が見つかりません",
  unauthorized: "ログインが必要です",
  csrf: "送信の確認に失敗しました。もう一度操作してください",
};
