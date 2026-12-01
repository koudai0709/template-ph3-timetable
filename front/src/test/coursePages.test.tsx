import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { AuthProvider } from "../auth/AuthContext.tsx";
import { routes } from "../routes.tsx";
import type { Course } from "../types.ts";

const course: Course = {
  id: 1, code: "CS101", name: "プログラミング入門", teacher: null,
  day: 1, period: 1, room: "J201", credits: 2, required: true,
};
const roomError = "J201 の月1にはすでに プログラミング入門 があります";

afterEach(() => {
  document.cookie = "XSRF-TOKEN=; Max-Age=0; Path=/";
});

function openPage(path: string, options: {
  role?: "student" | "staff";
  catalog?: () => Response | Promise<Response>;
} = {}) {
  const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
    const method = init?.method ?? "GET";
    if (method === "GET" && url === "/api/user") {
      return options.role
        ? Response.json({ id: 1, name: "テスト利用者", email: "test@example.test", is_admin: options.role === "staff" })
        : Response.json({}, { status: 401 });
    }
    if (method === "GET" && url === "/api/courses") {
      return options.catalog?.() ?? Response.json({ data: [course] });
    }
    if (method === "GET" && url === "/api/me/entries" && options.role === "student") {
      return Response.json({ data: [] });
    }
    if (method === "GET" && url === "/sanctum/csrf-cookie" && options.role === "staff") {
      document.cookie = "XSRF-TOKEN=test%2Btoken; Path=/";
      return new Response(null, { status: 204 });
    }
    if (method === "POST" && url === "/api/courses" && options.role === "staff") {
      if (new Headers(init?.headers).get("X-XSRF-TOKEN") !== "test+token") {
        return Response.json({}, { status: 419 });
      }
      return Response.json({ errors: { room: [roomError] } }, { status: 422 });
    }
    throw new Error(`想定外の通信 ${method} ${String(url)}`);
  });
  vi.stubGlobal("fetch", fetchMock);

  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<AuthProvider><RouterProvider router={router} /></AuthProvider>);
  return router;
}

test("授業登録が422なら該当する入力欄の近くにエラーを表示する", async () => {
  const user = userEvent.setup();
  openPage("/courses/new", { role: "staff" });

  await user.type(await screen.findByLabelText("授業コード"), "ZZ901");
  await user.type(screen.getByLabelText("授業名"), "テスト授業");
  await user.selectOptions(screen.getByLabelText("曜日"), "1");
  await user.type(screen.getByLabelText("時限"), "1");
  const room = screen.getByLabelText("教室");
  await user.type(room, "J201");
  await user.type(screen.getByLabelText("単位"), "2");
  await user.click(screen.getByRole("button", { name: "登録する" }));

  expect(await screen.findByText(roomError)).toBeVisible();
  expect(room).toHaveAccessibleDescription(roomError);
  expect(room).toHaveValue("J201");
});

test("授業一覧の応答前は読み込み中と表示する", async () => {
  let finish: ((response: Response) => void) | undefined;
  const catalog = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  openPage("/courses", { catalog: () => catalog });

  expect(screen.getByRole("status")).toHaveTextContent("読み込み中");
  expect(screen.queryByRole("table")).not.toBeInTheDocument();

  finish?.(Response.json({ data: [] }));
  await screen.findByText("授業はまだありません");
});

test("授業一覧の取得後は取得した授業を表示する", async () => {
  openPage("/courses");

  expect(await screen.findByRole("button", { name: course.name })).toBeVisible();
  expect(screen.getByRole("table")).toBeVisible();
});

test("授業一覧の取得に失敗すると理由を表示する", async () => {
  openPage("/courses", { catalog: () => Response.json({}, { status: 500 }) });

  expect(await screen.findByRole("alert")).toHaveTextContent("授業を読み込めませんでした");
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});

test("未ログインで自分の時間割を開くとログイン画面へ移動する", async () => {
  const router = openPage("/");

  expect(await screen.findByRole("heading", { name: "ログイン" })).toBeVisible();
  expect(router.state.location.pathname).toBe("/login");
  expect(screen.queryByRole("heading", { name: "自分の時間割" })).not.toBeInTheDocument();
});

test("ログイン済みなら自分の時間割を表示する", async () => {
  openPage("/", { role: "student" });

  expect(await screen.findByRole("heading", { name: "自分の時間割" })).toBeVisible();
  expect(await screen.findByText("合計 0 単位")).toBeVisible();
});
