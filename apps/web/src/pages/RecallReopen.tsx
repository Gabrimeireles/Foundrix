// Landing do link de recall (User Story 4) — autentica quem clica como
// dono do Quote e retoma o checkout de onde parou, revivendo o Quote se
// já tiver expirado (FR-006).
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { apiFetch, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { useStudioFlow } from "@/lib/studio-flow-context";
import { SiteHeader } from "@/components/SiteHeader";

type ReopenResponse = {
  accessToken: string;
  user: { id: string; role: "CUSTOMER" | "OPERATOR" | "ADMIN"; hasPassword: boolean };
  quoteId: string;
};

export default function RecallReopen() {
  const { quoteId } = useParams<{ quoteId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const { setQuoteId } = useStudioFlow();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get("token");
    if (!quoteId || !token) {
      setError("Link de recall inválido.");
      return;
    }

    apiFetch<ReopenResponse>(`/recall/${quoteId}/reopen?token=${encodeURIComponent(token)}`)
      .then((res) => {
        setSession(res.accessToken, res.user);
        setQuoteId(res.quoteId);
        navigate("/checkout", { replace: true });
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 409) {
          setError("Este orçamento já virou pedido — confira seus pedidos.");
        } else {
          setError("Não foi possível reabrir este link. Ele pode ter expirado ou já ter sido usado.");
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteId]);

  return (
    <div className="min-h-screen bg-graphite-800 flex flex-col">
      <SiteHeader />
      <main className="flex-1 max-w-md mx-auto text-white p-6 text-center flex flex-col items-center justify-center">
        {error ? (
          <>
            <h2 className="font-display text-display-sm mb-2">Não foi dessa vez</h2>
            <p className="text-body-md text-graphite-200 mb-5">{error}</p>
            <a href="/" className="inline-block bg-orange-500 hover:bg-orange-600 text-white font-bold text-body-md px-5 py-3 rounded-lg">
              Voltar para o início
            </a>
          </>
        ) : (
          <p className="text-body-md text-graphite-200">Retomando seu pedido...</p>
        )}
      </main>
    </div>
  );
}
