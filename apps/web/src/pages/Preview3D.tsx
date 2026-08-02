// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 2: 3D PREVIEW"
import { Suspense, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { apiFetch, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { useStudioFlow } from "@/lib/studio-flow-context";
import { GenerationBlockedNotice } from "@/components/GenerationBlockedNotice";
import { SiteHeader } from "@/components/SiteHeader";
import { StudioProgressBar } from "@/components/StudioProgressBar";

type GenerationAttemptView = {
  id: string;
  status: "PENDING" | "PROCESSING" | "DONE" | "FAILED";
  outputSignedUrl: string | null;
};

export default function Preview3D() {
  const navigate = useNavigate();
  const { user, setSession } = useAuth();
  const { cartoonAttemptId } = useStudioFlow();

  useEffect(() => {
    if (!cartoonAttemptId) navigate("/studio", { replace: true });
  }, [cartoonAttemptId, navigate]);

  // FR-010/Feature 4 (recall) — o preview 3D é a etapa mais cara (Meshy);
  // capturar o e-mail aqui (sem senha) filtra curioso de comprador e dá
  // pra quem recuperar depois quem abandonar sem fechar o pedido.
  if (!user) {
    return <EmailCaptureGate onDone={(token, u) => setSession(token, u)} />;
  }

  return <GenerationStep />;
}

function EmailCaptureGate({ onDone }: { onDone: (token: string, user: { id: string; role: "CUSTOMER" | "OPERATOR" | "ADMIN"; hasPassword: boolean }) => void }) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ accessToken: string; user: { id: string; role: "CUSTOMER" | "OPERATOR" | "ADMIN"; hasPassword: boolean } }>("/auth/capture-email", {
        method: "POST",
        body: { email }
      });
      onDone(res.accessToken, res.user);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? "Este e-mail já tem conta — faça login pra continuar." : "Não foi possível salvar seu e-mail agora.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-graphite-800">
      <SiteHeader />
      <StudioProgressBar />
      <main className="max-w-6xl mx-auto text-white px-4 lg:px-8 py-6 lg:py-14">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          <div>
            <h2 className="font-display text-display-md lg:text-display-lg mb-3">Qual é o seu e-mail?</h2>
            <p className="text-body-lg text-graphite-200 lg:max-w-md">
              A geração do modelo 3D é a etapa mais cara do processo — só pedimos seu e-mail aqui, sem senha, pra guardar seu progresso
              caso você precise voltar depois.
            </p>
          </div>
          <div className="bg-graphite-700 border border-graphite-600 rounded-2xl p-5 lg:p-7 lg:max-w-md lg:justify-self-end w-full">
            <div className="flex flex-col gap-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                className="w-full border border-graphite-500 bg-graphite-800 rounded-md px-3.5 py-3 text-body-md text-white"
              />
              {error && <p className="text-body-sm text-danger-500">{error}</p>}
              <button
                onClick={handleSubmit}
                disabled={submitting || !email}
                className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-body-lg py-3.5 rounded-lg shadow-cta"
              >
                {submitting ? "Salvando..." : "Continuar para o 3D"}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function GenerationStep() {
  const navigate = useNavigate();
  const { cartoonAttemptId, preview3dAttemptId, setPreview3dAttemptId } = useStudioFlow();
  const [attempt, setAttempt] = useState<GenerationAttemptView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current || !cartoonAttemptId) return;
    startedRef.current = true;

    async function start() {
      try {
        let id = preview3dAttemptId;
        if (!id) {
          const res = await apiFetch<{ id: string }>("/generation/preview-3d", {
            method: "POST",
            body: { cartoonGenerationAttemptId: cartoonAttemptId }
          });
          id = res.id;
          setPreview3dAttemptId(id);
        }
        await pollUntilDone(id);
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) {
          setBlocked(true);
        } else {
          setError("Não foi possível gerar o preview 3D. Sua tentativa não foi descontada — tente novamente.");
        }
      }
    }

    async function pollUntilDone(id: string) {
      for (let i = 0; i < 40; i++) {
        const res = await apiFetch<GenerationAttemptView>(`/generation/${id}`);
        setAttempt(res);
        if (res.status === "DONE" || res.status === "FAILED") return;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartoonAttemptId]);

  return (
    <div className="min-h-screen bg-graphite-800">
      <SiteHeader />
      <StudioProgressBar />
      <main className="max-w-6xl mx-auto text-white px-4 lg:px-8 py-6 lg:py-14">
        <div className="grid lg:grid-cols-[1.3fr,0.7fr] gap-8 lg:gap-16 lg:items-center">
          <div className="fx-hex relative bg-graphite-900 border border-graphite-600 rounded-2xl h-[280px] lg:h-[520px] flex items-center justify-center overflow-hidden">
            <div className="absolute top-3 right-3 bg-white/[.08] backdrop-blur-sm text-white text-label px-2.5 py-1.5 rounded-full border border-white/[.18] z-10">
              Prévia — não final
            </div>
            {attempt?.status === "DONE" && attempt.outputSignedUrl ? (
              <Canvas camera={{ position: [0, 0, 3] }}>
                <ambientLight intensity={0.7} />
                <directionalLight position={[2, 2, 2]} intensity={1} />
                <Suspense fallback={null}>
                  <Model url={attempt.outputSignedUrl} />
                </Suspense>
                <OrbitControls enablePan={false} />
              </Canvas>
            ) : (
              <span className="text-body-sm text-graphite-200">{error ?? "Gerando modelo 3D..."}</span>
            )}
          </div>

          <div>
            <h2 className="font-display text-display-md lg:text-display-lg mb-3">Prévia do modelo 3D</h2>
            <p className="text-body-md text-graphite-200 mb-6 lg:max-w-xs">
              Gire e dê zoom pra conferir os detalhes. Esta é uma prévia com marca d'água — o arquivo final de impressão só é liberado
              após o pagamento.
            </p>

            {blocked && <GenerationBlockedNotice kind="preview3d" />}

            <button
              onClick={() => navigate("/studio/orcamento")}
              disabled={attempt?.status !== "DONE"}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-body-lg py-3.5 rounded-lg shadow-cta transition-colors"
            >
              Aprovar e ver orçamento
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

function Model({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  return <primitive object={scene} scale={1.5} />;
}
