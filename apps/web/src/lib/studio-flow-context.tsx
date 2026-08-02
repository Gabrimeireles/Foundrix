import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { apiFetch } from "./api-client";
import { useAuth } from "./auth-context";

const SESSION_KEY_STORAGE = "foundrix_anonymous_session_key";

type StudioFlowValue = {
  /** Header extra a anexar em toda chamada do Studio — vazio quando autenticado (usa Bearer). */
  actorHeaders: Record<string, string>;
  actorReady: boolean;
  cartoonAttemptId: string | null;
  setCartoonAttemptId: (id: string | null) => void;
  preview3dAttemptId: string | null;
  setPreview3dAttemptId: (id: string | null) => void;
  quoteId: string | null;
  setQuoteId: (id: string | null) => void;
  orderId: string | null;
  setOrderId: (id: string | null) => void;
};

const StudioFlowContext = createContext<StudioFlowValue | null>(null);

export function StudioFlowProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [sessionKey, setSessionKey] = useState<string | null>(() => sessionStorage.getItem(SESSION_KEY_STORAGE));
  const [cartoonAttemptId, setCartoonAttemptId] = useState<string | null>(null);
  const [preview3dAttemptId, setPreview3dAttemptId] = useState<string | null>(null);
  const [quoteId, setQuoteId] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (user || sessionKey) return;
    // FR-018 — sessão anônima do Studio; criada uma vez e reaproveitada
    // enquanto durar a aba (sessionStorage), nunca persistida além disso.
    apiFetch<{ sessionKey: string }>("/auth/anonymous-session", { method: "POST" }).then((res) => {
      sessionStorage.setItem(SESSION_KEY_STORAGE, res.sessionKey);
      setSessionKey(res.sessionKey);
    });
  }, [user, sessionKey]);

  const actorHeaders: Record<string, string> = user ? {} : sessionKey ? { "x-session-key": sessionKey } : {};
  const actorReady = !!user || !!sessionKey;

  return (
    <StudioFlowContext.Provider
      value={{
        actorHeaders,
        actorReady,
        cartoonAttemptId,
        setCartoonAttemptId,
        preview3dAttemptId,
        setPreview3dAttemptId,
        quoteId,
        setQuoteId,
        orderId,
        setOrderId
      }}
    >
      {children}
    </StudioFlowContext.Provider>
  );
}

export function useStudioFlow() {
  const ctx = useContext(StudioFlowContext);
  if (!ctx) throw new Error("useStudioFlow deve ser usado dentro de <StudioFlowProvider>");
  return ctx;
}
