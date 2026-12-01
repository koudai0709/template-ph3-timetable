import { Link, useNavigate, useOutletContext, useSearchParams } from "react-router";
import { TimetableGrid } from "../components/TimetableGrid.tsx";
import { useAuth } from "../auth/AuthContext.tsx";
import type { Day } from "../types.ts";
import { errorMessages } from "./courseLoadState.ts";
import type { LayoutContext } from "./Layout.tsx";

const weekdays: { day: Day; label: string }[] = [
  { day: 1, label: "月" },
  { day: 2, label: "火" },
  { day: 3, label: "水" },
  { day: 4, label: "木" },
  { day: 5, label: "金" },
];

export function CoursesPage() {
  const { auth } = useAuth();
  const { catalog } = useOutletContext<LayoutContext>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const dayParam = searchParams.get("day");
  const selectedDay = weekdays.find(({ day }) => String(day) === dayParam)?.day;
  const courses = catalog.status === "success"
    ? catalog.data.filter((course) => selectedDay === undefined || course.day === selectedDay)
    : [];

  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-bold">授業一覧</h1>
      {auth.status === "signedIn" && auth.user.is_admin && (
        <Link to="/courses/new" className="inline-block text-blue-800 underline">授業を登録</Link>
      )}
      <label className="flex items-center gap-2">
        曜日
        <select
          className="rounded border border-slate-300 p-2"
          value={selectedDay ?? ""}
          onChange={(event) => {
            const day = event.currentTarget.value;
            setSearchParams(day === "" ? {} : { day });
          }}
        >
          <option value="">全部</option>
          {weekdays.map(({ day, label }) => (
            <option key={day} value={day}>{label}</option>
          ))}
        </select>
      </label>
      {catalog.status === "loading" && <p role="status">読み込み中</p>}
      {catalog.status === "error" && <p role="alert">{errorMessages[catalog.reason]}</p>}
      {catalog.status === "success" && (courses.length === 0 ? (
        <p>授業はまだありません</p>
      ) : (
        <TimetableGrid courses={courses} onSelectCourse={(id) => void navigate(`/courses/${id}`)} />
      ))}
    </section>
  );
}
