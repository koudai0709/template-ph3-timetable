import { useRef, useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router";
import { logIn } from "../api/auth.ts";
import { useAuth } from "../auth/AuthContext.tsx";
import { AuthCheck } from "../auth/RequireAuth.tsx";
import { errorMessages } from "./courseLoadState.ts";

function returnPath(state: unknown): string {
  if (typeof state !== "object" || state === null || !("from" in state) || typeof state.from !== "string") return "/";
  // アプリ内の認証が必要なページにだけ戻す。
  return /^\/(?:courses\/(?:new|[1-9][0-9]*\/edit)\/?)?(?:[?#][^\u0000-\u001f]*)?$/.test(state.from)
    ? state.from
    : "/";
}

export function LoginPage() {
  const { auth, signIn } = useAuth();
  const location = useLocation();
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ email: string[]; password: string[] }>({ email: [], password: [] });
  const [message, setMessage] = useState("");
  const inFlight = useRef(false);
  const target = returnPath(location.state);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (inFlight.current) return;
    const form = new FormData(event.currentTarget);
    const email = form.get("email");
    const password = form.get("password");
    if (typeof email !== "string" || typeof password !== "string") return;

    inFlight.current = true;
    setSubmitting(true);
    setErrors({ email: [], password: [] });
    setMessage("");
    try {
      const result = await logIn(email, password);
      if (result.ok) {
        signIn(result.user);
      } else if (result.reason === "rateLimited") {
        setMessage("ログインの試行回数が上限に達しました。しばらく待ってから再試行してください。");
      } else if (result.reason === "validation") {
        setErrors({ email: result.email, password: result.password });
        if (result.email.length === 0 && result.password.length === 0) setMessage("ログインできませんでした");
      } else {
        setMessage(result.reason === "server" ? "ログインできませんでした" : errorMessages[result.reason]);
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  if (auth.status === "checking") return <AuthCheck />;
  if (auth.status === "signedIn") return <Navigate to={target} replace />;

  return (
    <section className="max-w-sm space-y-4">
      <h1 className="text-2xl font-bold">ログイン</h1>
      <form className="space-y-3" onSubmit={submit}>
        {message && <p role="alert" className="text-red-700">{message}</p>}
        <div className="space-y-1">
          <label htmlFor="login-email" className="block font-medium">メールアドレス</label>
          <input className="w-full rounded border p-2" id="login-email" name="email" type="email" autoComplete="username" required aria-invalid={errors.email.length > 0} aria-describedby={errors.email.length ? "login-email-errors" : undefined} />
          {errors.email.length > 0 && <p id="login-email-errors" role="alert" className="text-red-700">{errors.email.join(" ")}</p>}
        </div>
        <div className="space-y-1">
          <label htmlFor="login-password" className="block font-medium">パスワード</label>
          <input className="w-full rounded border p-2" id="login-password" name="password" type="password" autoComplete="current-password" required aria-invalid={errors.password.length > 0} aria-describedby={errors.password.length ? "login-password-errors" : undefined} />
          {errors.password.length > 0 && <p id="login-password-errors" role="alert" className="text-red-700">{errors.password.join(" ")}</p>}
        </div>
        <button type="submit" className="rounded bg-blue-800 px-4 py-2 text-white disabled:opacity-50" disabled={submitting}>
          {submitting ? "ログイン中…" : "ログイン"}
        </button>
      </form>
    </section>
  );
}
