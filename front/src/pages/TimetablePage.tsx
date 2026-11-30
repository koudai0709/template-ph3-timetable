import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router";
import { applyForCourse, cancelEntry, getEntries, type TimetableEntry } from "../api/entries.ts";
import { AddCourseForm } from "../components/AddCourseForm.tsx";
import { SelectedCourseList } from "../components/SelectedCourseList.tsx";
import { TimetableGrid } from "../components/TimetableGrid.tsx";
import type { Course } from "../types.ts";
import { errorMessages, type LoadState } from "./courseLoadState.ts";
import type { LayoutContext } from "./Layout.tsx";

export function TimetablePage() {
  const { catalog } = useOutletContext<LayoutContext>();
  const [entries, setEntries] = useState<LoadState<TimetableEntry[]>>({ status: "loading" });
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const courses = catalog.status === "success" ? catalog.data : [];
  const activeCourses = entries.status === "success"
    ? entries.data.filter((entry) => entry.status !== "rejected").map((entry) => entry.course)
    : [];
  const totalCredits = activeCourses.reduce((total, course) => total + course.credits, 0);

  useEffect(() => {
    let ignore = false;
    void getEntries().then((result) => {
      if (!ignore) setEntries(result);
    });
    return () => { ignore = true; };
  }, []);

  async function addCourse(course: Course): Promise<void> {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setMessage("");
    try {
      const result = await applyForCourse(course.id);
      if (result.status === "success") {
        setEntries((current) => current.status === "success"
          ? { status: "success", data: [...current.data, result.data] }
          : current);
      } else if (result.status === "validation") {
        setMessage(result.messages.join(" ") || "この授業には申請できませんでした");
      } else {
        setMessage(result.reason === "server" ? "授業を申請できませんでした" : errorMessages[result.reason]);
      }
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  async function removeEntry(id: number): Promise<void> {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setMessage("");
    try {
      const result = await cancelEntry(id);
      if (result.status === "success") {
        setEntries((current) => current.status === "success"
          ? { status: "success", data: current.data.filter((entry) => entry.id !== id) }
          : current);
      } else {
        setMessage(result.reason === "server" ? "申請を取り消せませんでした" :
          result.reason === "notFound" ? "申請が見つかりません" : errorMessages[result.reason]);
      }
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-bold">自分の時間割</h1>
      {catalog.status === "loading" && <p role="status">読み込み中</p>}
      {catalog.status === "error" && <p role="alert">{errorMessages[catalog.reason]}</p>}
      {entries.status === "loading" && <p role="status">申請を読み込み中</p>}
      {entries.status === "error" && <p role="alert">{errorMessages[entries.reason]}</p>}
      {entries.status === "success" && (
        <>
          <fieldset disabled={saving}>
            <AddCourseForm courses={courses} onAdd={(course) => void addCourse(course)} />
          </fieldset>
          {message && <p role="alert">{message}</p>}
          <TimetableGrid courses={activeCourses} />
          <fieldset disabled={saving}>
            <SelectedCourseList entries={entries.data} onRemove={(id) => void removeEntry(id)} />
          </fieldset>
          <p>合計 {totalCredits} 単位</p>
        </>
      )}
    </section>
  );
}
