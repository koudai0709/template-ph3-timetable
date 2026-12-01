import type { CourseDetail } from "../api/courses.ts";
import { CourseReviews } from "./CourseReviews.tsx";

export function CourseDetailPanel({ course }: { course: CourseDetail }) {
  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold">{course.name}</h3>
      <dl>
        <dt className="font-medium">教室</dt>
        <dd>{course.room}</dd>
        <dt className="font-medium">担当</dt>
        <dd>{course.teacher ?? "担当未定"}</dd>
        <dt className="font-medium">単位数</dt>
        <dd>{course.credits} 単位</dd>
        <dt className="font-medium">タグ</dt>
        <dd>{course.tags.length === 0 ? "タグはありません" : course.tags.join("、")}</dd>
      </dl>
      <CourseReviews course={course} />
    </div>
  );
}
