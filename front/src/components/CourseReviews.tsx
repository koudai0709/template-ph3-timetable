import { useRef, useState, type FormEvent } from "react";
import { postReview, type CourseDetail, type ReviewUnavailableReason } from "../api/courses.ts";
import { useAuth } from "../auth/AuthContext.tsx";
import { errorMessages } from "../pages/courseLoadState.ts";

const unavailableMessages: Record<ReviewUnavailableReason, string> = {
  guest: "ログインするとレビューを書けます",
  not_approved: "受講が承認された授業にだけレビューを書けます",
  already_reviewed: "この授業にはもうレビューを書いています",
};

// 公開APIのレビューIDは正の整数。仮の投稿は一度に1件だけ。
const pendingId = -1;

export function CourseReviews({ course }: { course: CourseDetail }) {
  const { auth } = useAuth();
  const [reviews, setReviews] = useState(course.reviews);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [posted, setPosted] = useState(false);
  const inFlight = useRef(false);
  const reason = posted ? "already_reviewed" : course.review_unavailable_reason;

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (inFlight.current || !course.can_review || posted || auth.status !== "signedIn") return;

    const body = draft;
    inFlight.current = true;
    setSending(true);
    setError("");
    setDraft("");
    const pending = { id: pendingId, body, author: auth.user.name, created_at: new Date().toISOString() };
    setReviews((current) => [...current, pending]);

    try {
      const result = await postReview(course.id, body);
      if (result.status === "success") {
        setReviews((current) => current.map((review) => review.id === pendingId ? result.data : review));
        setPosted(true);
      } else {
        setReviews((current) => current.filter((review) => review.id !== pendingId));
        setDraft(body);
        if (result.status === "validation") {
          setError(result.messages.join(" ") || "レビューを投稿できませんでした");
        } else if (result.status === "forbidden") {
          setError(unavailableMessages.not_approved);
        } else {
          setError(result.reason === "server" ? "レビューを投稿できませんでした" : errorMessages[result.reason]);
        }
      }
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  return (
    <section className="space-y-3" aria-labelledby="reviews-heading">
      <h4 id="reviews-heading" className="font-medium">レビュー</h4>
      {reviews.length === 0 ? (
        <p>まだレビューはありません</p>
      ) : (
        <ul className="space-y-3">
          {reviews.map((review) => (
            <li key={review.id} className="border-t border-slate-200 pt-2">
              <p className="font-medium">{review.author}</p>
              <p className="whitespace-pre-wrap wrap-break-word">{review.body}</p>
              <time dateTime={review.created_at} className="text-sm text-slate-600">
                {review.created_at.slice(0, 10)}
              </time>
              {review.id === pendingId && <p role="status">送信中…</p>}
            </li>
          ))}
        </ul>
      )}
      {reason !== null ? (
        <p>{unavailableMessages[reason]}</p>
      ) : auth.status === "signedIn" && (
        <form className="max-w-lg space-y-2" onSubmit={submit}>
          <label htmlFor="review-body" className="block font-medium">レビュー本文</label>
          <textarea id="review-body" className="w-full rounded border p-2" required disabled={sending}
            value={draft} onChange={(event) => setDraft(event.currentTarget.value)}
            aria-invalid={error !== ""} aria-describedby={error ? "review-error" : undefined} />
          {error && <p id="review-error" role="alert" className="text-red-700">{error}</p>}
          <button type="submit" disabled={sending} className="rounded bg-blue-800 px-4 py-2 text-white disabled:opacity-50">
            レビューを投稿する
          </button>
        </form>
      )}
    </section>
  );
}
