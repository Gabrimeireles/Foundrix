// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 1: CARTOON RESULT"
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { useStudioFlow } from "@/lib/studio-flow-context";
import { SiteHeader } from "@/components/SiteHeader";
import { StudioProgressBar } from "@/components/StudioProgressBar";
import { CreditCounter } from "@/components/domain/CreditCounter";

type GenerationAttemptView = {
  id: string;
  status: "PENDING" | "PROCESSING" | "DONE" | "FAILED";
  outputSignedUrl: string | null;
};

export default function CartoonResult() {
  const navigate = useNavigate();
  const { actorHeaders, cartoonAttemptId } = useStudioFlow();

  useEffect(() => {
    if (!cartoonAttemptId) navigate("/studio", { replace: true });
  }, [cartoonAttemptId, navigate]);

  const { data: attempt, isLoading } = useQuery({
    queryKey: ["generation", cartoonAttemptId],
    queryFn: () => apiFetch<GenerationAttemptView>(`/generation/${cartoonAttemptId}`, { headers: actorHeaders }),
    enabled: !!cartoonAttemptId
  });

  return (
    <div className="min-h-screen bg-graphite-800">
      <SiteHeader />
      <StudioProgressBar />
      <main className="max-w-6xl mx-auto text-white px-4 lg:px-8 py-6 lg:py-14">
        <div className="grid lg:grid-cols-[1.2fr,0.8fr] gap-8 lg:gap-16 lg:items-center">
          <div className="relative bg-graphite-700 border border-graphite-600 rounded-2xl overflow-hidden aspect-square lg:aspect-[4/3] flex items-center justify-center">
            {isLoading && <span className="text-body-sm text-graphite-200">Carregando...</span>}
            {attempt?.status === "DONE" && attempt.outputSignedUrl && (
              <img src={attempt.outputSignedUrl} alt="Sua versão cartoon" className="w-full h-full object-cover" />
            )}
            {attempt?.status === "FAILED" && <span className="text-body-sm text-danger-500 px-4 text-center">Não foi possível gerar sua versão cartoon. Tente outra foto.</span>}
          </div>

          <div>
            <CreditCounter label="1ª geração gratuita usada" className="mb-3" />
            <h2 className="font-display text-display-md mb-3">Seu cartoon ficou assim</h2>
            <p className="text-body-md text-graphite-200 mb-7 lg:max-w-sm">
              Gostou? Continue para gerar o preview 3D e ver sua peça ganhar volume — ou envie outra foto pra tentar de novo.
            </p>
            <div className="flex flex-col gap-2.5 lg:max-w-xs">
              <button
                onClick={() => navigate("/studio/preview-3d")}
                disabled={attempt?.status !== "DONE"}
                className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-body-md py-3.5 rounded-md transition-colors"
              >
                Continuar para o 3D
              </button>
              <button onClick={() => navigate("/studio")} className="border border-graphite-500 text-white font-bold text-body-md py-3.5 rounded-md">
                Enviar outra foto
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
