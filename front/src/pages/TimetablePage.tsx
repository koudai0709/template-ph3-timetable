import { useOutletContext } from "react-router";
import { AddCourseForm } from "../components/AddCourseForm.tsx";
import { SelectedCourseList } from "../components/SelectedCourseList.tsx";
import { TimetableGrid } from "../components/TimetableGrid.tsx";
import { errorMessages } from "./courseLoadState.ts";
import type { LayoutContext } from "./Layout.tsx";

export function TimetablePage() {
  const { catalog, selectedCourses, notice, addCourse, removeCourse } = useOutletContext<LayoutContext>();
  const courses = catalog.status === "success" ? catalog.data : [];
  const totalCredits = selectedCourses.reduce((total, course) => total + course.credits, 0);

  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-bold">自分の時間割</h1>
      {catalog.status === "loading" && <p role="status">読み込み中</p>}
      {catalog.status === "error" && <p role="alert">{errorMessages[catalog.reason]}</p>}
      <AddCourseForm courses={courses} onAdd={addCourse} />
      {notice && <p role="status">{notice}</p>}
      <TimetableGrid courses={selectedCourses} />
      <SelectedCourseList courses={selectedCourses} onRemove={removeCourse} />
      <p>合計 {totalCredits} 単位</p>
    </section>
  );
}
