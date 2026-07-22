// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 0: UPLOAD / LANDING"
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SiteHeader } from "@/components/SiteHeader";
import { StudioProgressBar } from "@/components/StudioProgressBar";
import { GenerationBlockedNotice } from "@/components/GenerationBlockedNotice";
import { apiFetch, ApiError } from "@/lib/api-client";
import { useStudioFlow } from "@/lib/studio-flow-context";

const CARTOON_STYLES = [
  { key: "PIXAR_3D", label: "Estilo Pixar 3D" },
  { key: "ANIME", label: "Anime" },
  { key: "CHIBI", label: "Chibi" },
  { key: "COMIC_POP", label: "Quadrinho pop art" }
] as const;

export default function Upload() {
  const navigate = useNavigate();
  const { actorHeaders, actorReady, setCartoonAttemptId } = useStudioFlow();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [style, setStyle] = useState<(typeof CARTOON_STYLES)[number]["key"]>("PIXAR_3D");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);

  async function handleSubmit() {
    if (!photo || !actorReady) return;
    setSubmitting(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("photo", photo);
      form.append("style", style);
      const res = await apiFetch<{ id: string; status: string }>("/generation/cartoon", {
        method: "POST",
        body: form,
        headers: actorHeaders
      });
      setCartoonAttemptId(res.id);
      navigate("/studio/cartoon");
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setBlocked(true);
      } else {
        setError("Não foi possível gerar sua versão cartoon agora. Tente outra foto.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-graphite-800">
      <SiteHeader />
      <StudioProgressBar />
      <main className="max-w-6xl mx-auto text-white px-4 lg:px-8 py-6 lg:py-14">
        <div className="grid lg:grid-cols-[1.1fr,0.9fr] gap-10 lg:gap-16 items-start">
          <div>
            <div className="inline-flex items-center gap-2 bg-graphite-600 text-orange-400 text-label px-3 py-1.5 rounded-full mb-4">
              <span className="w-1.5 h-1.5 bg-orange-500 rotate-45" />
              Prévia fiel · Impressão nacional
            </div>
            <h1 className="font-display text-display-md lg:text-display-lg mb-3">Sua foto vira uma peça de verdade</h1>
            <p className="text-body-lg text-graphite-200 mb-6 lg:max-w-md">
              Envie uma foto, veja o cartoon, aprove o modelo 3D e receba a peça impressa na sua casa.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 mb-7 lg:max-w-lg">
              {photo ? (
                <div className="flex-1 bg-graphite-700 border border-graphite-600 rounded-lg p-3 flex items-center gap-3">
                  <img src={URL.createObjectURL(photo)} alt="Foto selecionada" className="w-16 h-16 object-cover rounded-md" />
                  <div className="flex-1 text-body-sm text-graphite-200 truncate">{photo.name}</div>
                  <button className="text-body-sm text-orange-400" onClick={() => setPhoto(null)}>
                    Trocar
                  </button>
                </div>
              ) : (
                <button
                  className="flex-1 bg-orange-500 hover:bg-orange-600 text-white font-bold text-body-lg py-3.5 rounded-lg shadow-cta transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Enviar minha foto
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
              />
              <a
                href="/biblioteca"
                className="flex-1 text-center border border-graphite-500 text-white font-bold text-body-lg py-3.5 rounded-lg"
              >
                Ver biblioteca de peças
              </a>
            </div>

            {photo && (
              <div className="lg:max-w-lg">
                <div className="text-label uppercase text-graphite-200 mb-2">Escolha um estilo</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2 mb-4">
                  {CARTOON_STYLES.map((s) => (
                    <button
                      key={s.key}
                      onClick={() => setStyle(s.key)}
                      className={`text-body-sm py-2.5 rounded-md border transition-colors ${
                        style === s.key ? "border-orange-500 bg-graphite-700 text-white" : "border-graphite-600 text-graphite-200"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                {error && <p className="text-body-sm text-danger-500 mb-3">{error}</p>}
                {blocked ? (
                  <GenerationBlockedNotice kind="cartoon" />
                ) : (
                  <button
                    onClick={handleSubmit}
                    disabled={submitting || !actorReady}
                    className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-body-lg py-3.5 rounded-lg shadow-cta transition-colors"
                  >
                    {submitting ? "Gerando cartoon..." : "Gerar cartoon (1ª grátis)"}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
            <StepCard n={1} title="Foto" desc="Uma selfie ou foto de corpo inteiro" />
            <StepCard n={2} title="Cartoon" desc="Estilo ilustrado, gerado em segundos" />
            <StepCard n={3} title="Peça física" desc="Impressa em 3D e enviada até você" />
          </div>
        </div>
      </main>
    </div>
  );
}

function StepCard({ n, title, desc }: { n: number; title: string; desc: string }) {
  return (
    <div className="bg-graphite-700 border border-graphite-600 rounded-lg p-4 flex gap-3.5 items-center">
      <div className="w-16 h-16 rounded-md flex-none bg-[repeating-linear-gradient(45deg,theme(colors.graphite.600)_0_8px,theme(colors.graphite.700)_8px_16px)]" />
      <div>
        <div className="font-bold text-body-md text-white">
          {n}. {title}
        </div>
        <div className="text-body-sm text-graphite-200">{desc}</div>
      </div>
    </div>
  );
}
