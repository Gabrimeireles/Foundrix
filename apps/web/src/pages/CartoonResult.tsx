// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 1: CARTOON RESULT"
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { useStudioFlow } from "@/lib/studio-flow-context";

type GenerationAttemptView = {
  id: string;
  status: "PENDING" | "PROCESSING" | "DONE" | "FAILED";
  outputSignedUrl: string | null;
};

export default function CartoonResult() {
  const navigate = useNavigate();
  const { actorHeaders, cartoonAttemptId } = useStudioFlow();

  useEffect(() => {
    if (!cartoonAttemptId) navigate("/", { replace: true });
  }, [cartoonAttemptId, navigate]);

  const { data: attempt, isLoading } = useQuery({
    queryKey: ["generation", cartoonAttemptId],
    queryFn: () => apiFetch<GenerationAttemptView>(`/generation/${cartoonAttemptId}`, { headers: actorHeaders }),
    enabled: !!cartoonAttemptId
  });

  return (
    <main className="min-h-screen bg-graphite-800 text-white p-4 max-w-[520px] mx-auto">
      <div className="flex items-center justify-between gap-2 flex-wrap mb-3.5">
        <h2 className="font-display text-display-sm">Seu cartoon ficou assim</h2>
        <div className="bg-graphite-600 text-orange-400 text-label px-2.5 py-1 rounded-full whitespace-nowrap">1ª geração gratuita usada</div>
      </div>

      <div className="relative bg-graphite-700 border border-graphite-600 rounded-2xl overflow-hidden mb-3.5 aspect-square flex items-center justify-center">
        {isLoading && <span className="text-body-sm text-graphite-200">Carregando...</span>}
        {attempt?.status === "DONE" && attempt.outputSignedUrl && (
          <img src={attempt.outputSignedUrl} alt="Sua versão cartoon" className="w-full h-full object-cover" />
        )}
        {attempt?.status === "FAILED" && <span className="text-body-sm text-danger-500 px-4 text-center">Não foi possível gerar sua versão cartoon. Tente outra foto.</span>}
      </div>

      <div className="flex flex-col gap-2.5 mb-6">
        <button
          onClick={() => navigate("/studio/preview-3d")}
          disabled={attempt?.status !== "DONE"}
          className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-body-md py-3.5 rounded-md transition-colors"
        >
          Continuar para o 3D
        </button>
        <button onClick={() => navigate("/")} className="border border-graphite-500 text-white font-bold text-body-md py-3.5 rounded-md">
          Enviar outra foto
        </button>
      </div>
    </main>
  );
}
