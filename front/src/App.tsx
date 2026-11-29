// W3 からの画面の入口。pnpm dev で開くと、この App が表示される
import { useEffect, useState } from "react";
import { getCourseDetail, getCourses, type CourseDetail, type CourseLoadError } from "./api/courses.ts";
import { AddCourseForm } from "./components/AddCourseForm.tsx";
import { CourseDetailPanel } from "./components/CourseDetailPanel.tsx";
import { SelectedCourseList } from "./components/SelectedCourseList.tsx";
import { TimetableGrid } from "./components/TimetableGrid.tsx";
import type { Course, Day } from "./types.ts";

type LoadState<T> =
  | { status: "loading" }
  | { status: "error"; reason: CourseLoadError }
  | { status: "success"; data: T };

const errorMessages: Record<CourseLoadError, string> = {
  network: "通信できませんでした",
  server: "授業を読み込めませんでした",
  invalid: "授業のデータに不備があります",
};

const dayLabels: Record<Day, string> = {
  1: "月",
  2: "火",
  3: "水",
  4: "木",
  5: "金",
};

export default function App() {
  const [catalog, setCatalog] = useState<LoadState<Course[]>>({ status: "loading" });
  const [detailId, setDetailId] = useState<number | null>(null);
  const [detail, setDetail] = useState<LoadState<CourseDetail>>({ status: "loading" });
  const [selectedCourses, setSelectedCourses] = useState<Course[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const totalCredits = selectedCourses.reduce((total, course) => total + course.credits, 0);
  const courses = catalog.status === "success" ? catalog.data : [];

  useEffect(() => {
    void getCourses().then(setCatalog);
  }, []);

  useEffect(() => {
  if (detailId === null) return;

  let ignore = false;

  void getCourseDetail(detailId).then((result) => {
    if (ignore) return;
    setDetail(result);
  });

  return () => {
    ignore = true;
  };
}, [detailId]);

  function selectCourse(id: number): void {
    if (id !== detailId) {
      setDetail({ status: "loading" });
      setDetailId(id);
    }
  }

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

  return (
    <main className="space-y-4 p-4">
      <section className="space-y-3">
        <h1 className="text-2xl font-bold">全授業</h1>
        {catalog.status === "loading" && <p role="status">読み込み中</p>}
        {catalog.status === "error" && <p role="alert">{errorMessages[catalog.reason]}</p>}
        {catalog.status === "success" && (courses.length === 0 ? (
          <p>授業はまだありません</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <TimetableGrid courses={courses} onSelectCourse={selectCourse} />
            <aside className="rounded border border-slate-200 p-4">
              <h2 className="mb-2 font-semibold">授業の詳細</h2>
              {detailId === null ? (
                <p>授業を選んでください</p>
              ) : (
                <>
                  {detail.status === "loading" && <p role="status">読み込み中</p>}
                  {detail.status === "error" && <p role="alert">{errorMessages[detail.reason]}</p>}
                  {detail.status === "success" && <CourseDetailPanel course={detail.data} />}
                </>
              )}
            </aside>
          </div>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">自分の時間割</h2>
        <AddCourseForm courses={courses} onAdd={addCourse} />
        {notice && <p role="status">{notice}</p>}
        <TimetableGrid courses={selectedCourses} />
        <SelectedCourseList courses={selectedCourses} onRemove={removeCourse} />
        <p>合計 {totalCredits} 単位</p>
      </section>
    </main>
  );
}
