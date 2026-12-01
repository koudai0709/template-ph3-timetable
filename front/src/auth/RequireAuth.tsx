import { Navigate, Outlet, useLocation, useOutletContext } from "react-router";
import { errorMessages } from "../pages/courseLoadState.ts";
import type { LayoutContext } from "../pages/Layout.tsx";
import { useAuth } from "./AuthContext.tsx";

export function AuthCheck() {
  const { checkError, retryCheck } = useAuth();
  if (!checkError) return <p role="status">ログイン状態を確認中</p>;

  return (
    <div className="space-y-2">
      <p role="alert">{errorMessages[checkError]}</p>
      <button type="button" className="rounded border px-2 py-1" onClick={retryCheck}>もう一度確認する</button>
    </div>
  );
}

export function RequireAuth({ staffOnly = false }: { staffOnly?: boolean }) {
  const { auth } = useAuth();
  const location = useLocation();
  const layout = useOutletContext<LayoutContext>();

  if (auth.status === "checking") return <AuthCheck />;
  if (auth.status === "guest") {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />;
  }
  if (staffOnly && !auth.user.is_admin) {
    return <p role="alert">このページを見る権限がありません</p>;
  }
  return <Outlet key={auth.user.id} context={layout} />;
}
