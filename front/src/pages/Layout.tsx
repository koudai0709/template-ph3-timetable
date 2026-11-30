import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router";
import { getCourses } from "../api/courses.ts";
import type { Course, Day } from "../types.ts";
import type { LoadState } from "./courseLoadState.ts";

export type LayoutContext = {
  catalog: LoadState<Course[]>;
  selectedCourses: Course[];
  notice: string | null;
  addCourse: (course: Course) => void;
  removeCourse: (id: number) => void;
  refreshCatalog: () => void;
};

const dayLabels: Record<Day, string> = {
  1: "月",
  2: "火",
  3: "水",
  4: "木",
  5: "金",
};

export function Layout() {
  const [catalog, setCatalog] = useState<LoadState<Course[]>>({ status: "loading" });
  const [selectedCourses, setSelectedCourses] = useState<Course[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [catalogVersion, setCatalogVersion] = useState(0);

  useEffect(() => {
    let ignore = false;
    void getCourses().then((result) => {
      if (!ignore) setCatalog(result);
    });
    return () => { ignore = true; };
  }, [catalogVersion]);

  function addCourse(course: Course): void {
    const existing = selectedCourses.find(
      (selected) => selected.day === course.day && selected.period === course.period,
    );
    if (existing) {
      setNotice(`${dayLabels[existing.day]}${existing.period}にはすでに ${existing.name} があります`);
      return;
    }

    setSelectedCourses([...selectedCourses, course]);
    setNotice(null);
  }

  function removeCourse(id: number): void {
    setSelectedCourses((current) => current.filter((course) => course.id !== id));
  }

  function refreshCatalog(): void {
    setCatalogVersion((current) => current + 1);
  }

  const context: LayoutContext = { catalog, selectedCourses, notice, addCourse, removeCourse, refreshCatalog };

  return (
    <>
      <header className="border-b border-slate-200 px-4 py-3">
        <nav aria-label="メインナビゲーション" className="flex flex-wrap gap-4 text-blue-800">
          <NavLink to="/" end className="underline aria-[current=page]:font-bold">自分の時間割</NavLink>
          <NavLink to="/courses" className="underline aria-[current=page]:font-bold">授業一覧</NavLink>
        </nav>
      </header>
      <main className="p-4">
        <Outlet context={context} />
      </main>
    </>
  );
}
