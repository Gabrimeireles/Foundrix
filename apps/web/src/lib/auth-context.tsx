import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { apiFetch, setAccessToken as setApiAccessToken } from "./api-client";

export type AuthUser = { id: string; role: "CUSTOMER" | "OPERATOR" | "ADMIN"; hasPassword: boolean } | null;

type AuthContextValue = {
  user: AuthUser;
  /** true só durante a tentativa de reidratação inicial (mount) — usado por RequireAuth/RequireRole pra não redirecionar cedo demais. */
  loading: boolean;
  setSession: (accessToken: string, user: NonNullable<AuthUser>) => void;
  updateUser: (patch: Partial<NonNullable<AuthUser>>) => void;
  clearSession: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser>(null);
  const [loading, setLoading] = useState(true);

  const setSession = (accessToken: string, nextUser: NonNullable<AuthUser>) => {
    setApiAccessToken(accessToken);
    setUser(nextUser);
  };

  const clearSession = () => {
    setApiAccessToken(null);
    setUser(null);
  };

  /** Atualiza campos do usuário em memória sem mexer no access token (ex.: hasPassword após completar cadastro). */
  const updateUser = (patch: Partial<NonNullable<AuthUser>>) => {
    setUser((current) => (current ? { ...current, ...patch } : current));
  };

  useEffect(() => {
    // O access token só vive em memória (nunca localStorage) — uma
    // navegação que recarregue a página perde o estado do React. Como o
    // fluxo agora autentica cedo (captura de e-mail antes do preview 3D,
    // bem antes do checkout), tenta reidratar a sessão via refresh cookie
    // (httpOnly) uma vez ao montar, silenciosamente.
    apiFetch<{ accessToken: string; user: NonNullable<AuthUser> }>("/auth/refresh", { method: "POST", skipAuthRetry: true })
      .then((res) => setSession(res.accessToken, res.user))
      .catch(() => {
        /* sem sessão válida — segue anônimo, comportamento normal */
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <AuthContext.Provider value={{ user, loading, setSession, updateUser, clearSession }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de <AuthProvider>");
  return ctx;
}

/** Bloqueia rotas de conta cadastrada (ex.: acompanhamento de pedido) — sessão anônima não basta. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  // Espera a reidratação inicial (refresh cookie) resolver antes de decidir —
  // sem isso, toda navegação direta/reload derrubava até quem estava autenticado.
  if (loading) return null;
  if (!user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

/** Bloqueia rotas do painel admin a quem não for operador/admin. */
export function RequireRole({ children, roles }: { children: ReactNode; roles: Array<"OPERATOR" | "ADMIN"> }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user || !roles.includes(user.role as "OPERATOR" | "ADMIN")) return <Navigate to="/" replace />;
  return <>{children}</>;
}
