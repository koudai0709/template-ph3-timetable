import type { CourseDetail } from "../api/courses.ts";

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
      <h4 className="font-medium">レビュー</h4>
      {course.reviews.length === 0 ? (
        <p>まだレビューはありません</p>
      ) : (
        <ul className="space-y-3">
          {course.reviews.map((review) => (
            <li key={review.id} className="border-t border-slate-200 pt-2">
              <p className="font-medium">{review.author}</p>
              <p className="whitespace-pre-wrap wrap-break-word">{review.body}</p>
              <time dateTime={review.created_at} className="text-sm text-slate-600">
                {review.created_at.slice(0, 10)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
