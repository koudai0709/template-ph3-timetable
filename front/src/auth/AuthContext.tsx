import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getUser, type AuthUser } from "../api/auth.ts";
import { onUnauthorized, sessionChanged, type ApiError } from "../api/http.ts";

export type AuthState =
  | { status: "checking" }
  | { status: "guest" }
  | { status: "signedIn"; user: AuthUser };

type AuthContextValue = {
  auth: AuthState;
  checkError: ApiError | null;
  retryCheck: () => void;
  signIn: (user: AuthUser) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({ status: "checking" });
  const [checkError, setCheckError] = useState<ApiError | null>(null);
  const [checkVersion, setCheckVersion] = useState(0);

  useEffect(() => onUnauthorized(() => {
    sessionChanged();
    setAuth({ status: "guest" });
  }), []);

  useEffect(() => {
    let ignore = false;
    void getUser().then((result) => {
      if (ignore) return;
      if (result.ok) setAuth({ status: "signedIn", user: result.user });
      else if (result.reason === "unauthorized") setAuth({ status: "guest" });
      else setCheckError(result.reason);
    });
    return () => { ignore = true; };
  }, [checkVersion]);

  function retryCheck(): void {
    setCheckError(null);
    setCheckVersion((current) => current + 1);
  }

  function signIn(user: AuthUser): void {
    sessionChanged();
    setAuth({ status: "signedIn", user });
  }

  function signOut(): void {
    sessionChanged();
    setAuth({ status: "guest" });
  }

  return (
    <AuthContext.Provider value={{ auth, checkError, retryCheck, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("AuthProvider が必要です。");
  return context;
}
