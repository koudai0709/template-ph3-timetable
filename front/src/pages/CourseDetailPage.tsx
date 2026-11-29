import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { getCourseDetail, type CourseDetail } from "../api/courses.ts";
import { CourseDetailPanel } from "../components/CourseDetailPanel.tsx";
import { errorMessages, type LoadState } from "./courseLoadState.ts";

export function CourseDetailPage() {
  const { id } = useParams();
  const courseId = parseCourseId(id);

  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-bold">授業の詳細</h1>
      {courseId === null ? (
        <p role="alert">{errorMessages.notFound}</p>
      ) : (
        <CourseDetailContent key={courseId} id={courseId} />
      )}
    </section>
  );
}

function parseCourseId(id: string | undefined): number | null {
  if (id === undefined || !/^[1-9][0-9]*$/.test(id)) {
    return null;
  }

  const courseId = Number(id);
  return Number.isSafeInteger(courseId) ? courseId : null;
}

function CourseDetailContent({ id }: { id: number }) {
  const [detail, setDetail] = useState<LoadState<CourseDetail>>({ status: "loading" });

  useEffect(() => {
    let ignore = false;
    void getCourseDetail(id).then((result) => {
      if (!ignore) {
        setDetail(result);
      }
    });
    return () => {
      ignore = true;
    };
  }, [id]);

  return (
    <>
      {detail.status === "loading" && <p role="status">読み込み中</p>}
      {detail.status === "error" && <p role="alert">{errorMessages[detail.reason]}</p>}
      {detail.status === "success" && <CourseDetailPanel course={detail.data} />}
    </>
  );
}
