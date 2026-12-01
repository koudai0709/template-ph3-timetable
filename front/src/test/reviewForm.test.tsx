import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import type { ReviewUnavailableReason } from "../api/courses.ts";
import { AuthProvider } from "../auth/AuthContext.tsx";
import { routes } from "../routes.tsx";

const course = {
  id: 1, code: "CS101", name: "プログラミング入門", teacher: null,
  day: 1, period: 1, room: "J201", credits: 2, required: true,
};
const existing = { id: 4, body: "既存のレビュー", author: "別の学生", created_at: "2026-11-25T00:00:00Z" };
const student = { id: 1, name: "テスト学生", email: "test@example.test", is_admin: false };
const submitName = "レビューを投稿する";

afterEach(() => {
  document.cookie = "XSRF-TOKEN=; Max-Age=0; Path=/";
});

function openDetail(reason: ReviewUnavailableReason | null, post?: () => Promise<Response>) {
  const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
    const method = init?.method ?? "GET";
    if (url === "/api/user" && method === "GET") {
      return reason === "guest" ? Response.json({}, { status: 401 }) : Response.json(student);
    }
    if (url === "/api/courses" && method === "GET") return Response.json({ data: [course] });
    if (url === "/api/courses/1" && method === "GET") {
      return Response.json({ data: {
        ...course, tags: [], reviews: [existing],
        can_review: reason === null, review_unavailable_reason: reason,
      } });
    }
    if (url === "/sanctum/csrf-cookie" && method === "GET") {
      document.cookie = "XSRF-TOKEN=review%2Btest; Path=/";
      return new Response(null, { status: 204 });
    }
    if (url === "/api/courses/1/reviews" && method === "POST" && post) {
      if (new Headers(init?.headers).get("X-XSRF-TOKEN") !== "review+test") {
        return Response.json({}, { status: 419 });
      }
      return post();
    }
    throw new Error(`想定外の通信 ${method} ${String(url)}`);
  });
  vi.stubGlobal("fetch", fetchMock);

  const router = createMemoryRouter(routes, { initialEntries: ["/courses/1"] });
  render(<AuthProvider><RouterProvider router={router} /></AuthProvider>);
  return fetchMock;
}

function holdResponse() {
  let resolve: ((response: Response) => void) | undefined;
  const pending = new Promise<Response>((finish) => { resolve = finish; });
  return { post: () => pending, respond: (response: Response) => resolve?.(response) };
}

async function submitReview(body: string) {
  const user = userEvent.setup();
  const input = await screen.findByRole("textbox", { name: "レビュー本文" });
  await user.click(input);
  await user.paste(body);
  await user.click(screen.getByRole("button", { name: submitName }));
  return user;
}

function reviewList() {
  return within(screen.getByRole("region", { name: "レビュー" })).getByRole("list");
}

test("承認された学生には投稿フォームが出る", async () => {
  openDetail(null);
  const input = await screen.findByRole("textbox", { name: "レビュー本文" });
  expect(input).toBeVisible();
  expect(within(screen.getByRole("region", { name: "レビュー" })).getByRole("button", { name: submitName })).toBeVisible();
});

test("ログインしていなければ書けない理由が出る", async () => {
  openDetail("guest");
  expect(await screen.findByText("ログインするとレビューを書けます")).toBeVisible();
  expect(screen.queryByRole("textbox", { name: "レビュー本文" })).not.toBeInTheDocument();
});

test("受講未承認なら書けない理由が出る", async () => {
  openDetail("not_approved");
  expect(await screen.findByText("受講が承認された授業にだけレビューを書けます")).toBeVisible();
  expect(screen.queryByRole("textbox", { name: "レビュー本文" })).not.toBeInTheDocument();
});

test("投稿済みなら書けない理由が出る", async () => {
  openDetail("already_reviewed");
  expect(await screen.findByText("この授業にはもうレビューを書いています")).toBeVisible();
  expect(screen.queryByRole("textbox", { name: "レビュー本文" })).not.toBeInTheDocument();
});

test("応答が届く前にレビューが一覧に出る", async () => {
  const response = holdResponse();
  const fetchMock = openDetail(null, response.post);
  const body = "応答待ちのレビュー";
  const user = await submitReview(body);

  expect(within(reviewList()).getByText(body)).toBeVisible();
  expect(within(reviewList()).getByText("送信中…")).toBeVisible();
  const button = screen.getByRole("button", { name: submitName });
  expect(button).toBeDisabled();
  await user.click(button);
  expect(fetchMock.mock.calls.filter(([url, init]) => url === "/api/courses/1/reviews" && init?.method === "POST")).toHaveLength(1);

  response.respond(Response.json({ data: { ...existing, id: 5, body } }, { status: 201 }));
  await screen.findByText("この授業にはもうレビューを書いています");
});

test("成功したら仮のレビューが正式なレビューに替わる", async () => {
  const response = holdResponse();
  openDetail(null, response.post);
  const body = "正式になるレビュー";
  await submitReview(body);
  expect(within(reviewList()).getByText(student.name)).toBeVisible();

  response.respond(Response.json({ data: { ...existing, id: 5, body, author: "正式な投稿者名" } }, { status: 201 }));
  expect(await screen.findByText("この授業にはもうレビューを書いています")).toBeVisible();
  expect(within(reviewList()).getByText("正式な投稿者名")).toBeVisible();
  expect(within(reviewList()).queryByText(student.name)).not.toBeInTheDocument();
  expect(within(reviewList()).getAllByText(body)).toHaveLength(1);
  expect(within(reviewList()).getByText(existing.body)).toBeVisible();
});

test("失敗したら一覧から消え、本文が戻り、エラーが出る", async () => {
  const response = holdResponse();
  const fetchMock = openDetail(null, response.post);
  const body = "あ".repeat(501);
  await submitReview(body);
  expect(within(reviewList()).getByText(body)).toBeVisible();
  expect(fetchMock).toHaveBeenCalledWith("/api/courses/1/reviews", expect.objectContaining({
    method: "POST", body: JSON.stringify({ body }),
  }));

  const message = "レビューは500文字以内で入力してください。";
  response.respond(Response.json({ errors: { body: [message] } }, { status: 422 }));
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(within(reviewList()).queryByText(body)).not.toBeInTheDocument();
  expect(within(reviewList()).getByText(existing.body)).toBeVisible();
  expect(screen.getByRole("textbox", { name: "レビュー本文" })).toHaveValue(body);
  expect(screen.getByRole("button", { name: submitName })).toBeEnabled();
});
