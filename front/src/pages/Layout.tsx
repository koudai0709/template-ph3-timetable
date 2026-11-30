import { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { logOut } from "../api/auth.ts";
import { getCourses } from "../api/courses.ts";
import { useAuth } from "../auth/AuthContext.tsx";
import type { Course } from "../types.ts";
import { errorMessages, type LoadState } from "./courseLoadState.ts";

export type LayoutContext = {
  catalog: LoadState<Course[]>;
  refreshCatalog: () => void;
};

export function Layout() {
  const { auth, signOut } = useAuth();
  const [catalog, setCatalog] = useState<LoadState<Course[]>>({ status: "loading" });
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let ignore = false;
    void getCourses().then((result) => {
      if (!ignore) setCatalog(result);
    });
    return () => { ignore = true; };
  }, [catalogVersion]);

  async function handleLogout(): Promise<void> {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError("");
    try {
      const result = await logOut();
      if (result.ok) signOut();
      else if (result.reason !== "unauthorized") {
        setLogoutError(result.reason === "server" ? "ログアウトできませんでした" : errorMessages[result.reason]);
      }
    } finally {
      setLoggingOut(false);
    }
  }

  function refreshCatalog(): void {
    setCatalogVersion((current) => current + 1);
  }

  const context: LayoutContext = { catalog, refreshCatalog };

  return (
    <>
      <header className="border-b border-slate-200 px-4 py-3">
        <nav aria-label="メインナビゲーション" className="flex flex-wrap gap-4 text-blue-800">
          <NavLink to="/" end className="underline aria-[current=page]:font-bold">自分の時間割</NavLink>
          <NavLink to="/courses" className="underline aria-[current=page]:font-bold">授業一覧</NavLink>
          {auth.status === "guest" && <Link to="/login" className="underline">ログイン</Link>}
          {auth.status === "signedIn" && (
            <span className="flex flex-wrap items-center gap-3">
              <span className="text-slate-800">{auth.user.name}</span>
              <button type="button" className="underline disabled:opacity-50" onClick={() => void handleLogout()} disabled={loggingOut}>
                ログアウト
              </button>
            </span>
          )}
        </nav>
        {auth.status === "signedIn" && logoutError && <p role="alert" className="text-red-700">{logoutError}</p>}
      </header>
      <main className="p-4">
        <Outlet context={context} />
      </main>
    </>
  );
}
