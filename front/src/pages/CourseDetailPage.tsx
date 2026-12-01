import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { useAuth } from "../auth/AuthContext.tsx";
import { getCourseDetail, type CourseDetail } from "../api/courses.ts";
import { CourseDetailPanel } from "../components/CourseDetailPanel.tsx";
import { CourseForm } from "../components/CourseForm.tsx";
import { errorMessages, type LoadState } from "./courseLoadState.ts";

export function CourseDetailPage({ editing = false }: { editing?: boolean }) {
  const { auth } = useAuth();
  const { id } = useParams();
  const courseId = parseCourseId(id);
  const viewer = auth.status === "signedIn" ? auth.user.id : "guest";

  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-bold">{editing ? "授業を更新" : "授業の詳細"}</h1>
      {courseId === null ? (
        <p role="alert">{errorMessages.notFound}</p>
      ) : (
        <CourseDetailContent key={`${courseId}-${editing}-${viewer}`} id={courseId} editing={editing} />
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

function CourseDetailContent({ id, editing }: { id: number; editing: boolean }) {
  const { auth } = useAuth();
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
      {detail.status === "success" && (editing ? (
        <CourseForm course={detail.data} />
      ) : (
        <>
          {auth.status === "signedIn" && auth.user.is_admin && (
            <Link to={`/courses/${id}/edit`} className="inline-block text-blue-800 underline">授業を編集</Link>
          )}
          <CourseDetailPanel course={detail.data} />
        </>
      ))}
    </>
  );
}
