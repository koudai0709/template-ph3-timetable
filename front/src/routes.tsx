import type { RouteObject } from "react-router";
import { Layout } from "./pages/Layout.tsx";
import { TimetablePage } from "./pages/TimetablePage.tsx";
import { CoursesPage } from "./pages/CoursesPage.tsx";
import { CourseDetailPage } from "./pages/CourseDetailPage.tsx";
import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { NewCoursePage } from "./pages/NewCoursePage.tsx";
import { LoginPage } from "./pages/LoginPage.tsx";
import { RequireAuth } from "./auth/RequireAuth.tsx";

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { element: <RequireAuth />, children: [{ index: true, element: <TimetablePage /> }] },
      { path: "login", element: <LoginPage /> },
      { path: "courses", element: <CoursesPage /> },
      { path: "courses/:id", element: <CourseDetailPage /> },
      {
        element: <RequireAuth staffOnly />,
        children: [
          { path: "courses/new", element: <NewCoursePage /> },
          { path: "courses/:id/edit", element: <CourseDetailPage editing /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
