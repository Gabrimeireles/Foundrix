// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 3: ORÇAMENTO (light surface)"
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch, ApiError } from "@/lib/api-client";
import { useStudioFlow } from "@/lib/studio-flow-context";
import { SiteHeader } from "@/components/SiteHeader";
import { StudioProgressBar } from "@/components/StudioProgressBar";

const SIZES = [
  { key: "SMALL", label: "Pequena (~10cm)" },
  { key: "MEDIUM", label: "Média (~15cm)" },
  { key: "LARGE", label: "Grande (~22cm)" }
] as const;
const MATERIALS = [
  { key: "PLA", label: "PLA colorido" },
  { key: "PETG", label: "PETG resistente" },
  { key: "RESIN", label: "Resina (alto detalhe)" }
] as const;
const COMPLEXITIES = [
  { key: "SIMPLE", label: "Simples" },
  { key: "MEDIUM", label: "Média" },
  { key: "DETAILED", label: "Detalhada" }
] as const;

type QuoteResult = {
  id: string;
  basePriceBrl: string;
  operationalCostBrl: string;
  priceBrl: string;
  expiresAt: string;
};

function formatBrl(value: string | number): string {
  return Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function Quote() {
  const navigate = useNavigate();
  const { actorHeaders, preview3dAttemptId, setQuoteId } = useStudioFlow();
  const [size, setSize] = useState<(typeof SIZES)[number]["key"]>("MEDIUM");
  const [material, setMaterial] = useState<(typeof MATERIALS)[number]["key"]>("PLA");
  const [complexity, setComplexity] = useState<(typeof COMPLEXITIES)[number]["key"]>("SIMPLE");
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!preview3dAttemptId) navigate("/studio", { replace: true });
  }, [preview3dAttemptId, navigate]);

  async function handleCalculate() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<QuoteResult>("/quotes", {
        method: "POST",
        body: { preview3dGenerationAttemptId: preview3dAttemptId, size, material, complexity },
        headers: actorHeaders
      });
      setQuote(res);
      setQuoteId(res.id);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? "Crie sua conta para gerar o orçamento." : "Não foi possível calcular o orçamento agora.");
    } finally {
      setLoading(false);
    }
  }

  const expiresInDays = quote ? Math.max(0, Math.ceil((new Date(quote.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : null;

  return (
    <div className="min-h-screen bg-surface-light">
      <SiteHeader />
      <StudioProgressBar />
      <main className="max-w-6xl mx-auto text-surface-text px-4 lg:px-8 py-6 lg:py-14">
        <div className="grid lg:grid-cols-[1fr,1fr] gap-10 lg:gap-16 lg:items-start">
          <div>
            <div className="flex items-center justify-between mb-3.5 flex-wrap gap-2">
              <h2 className="font-display text-display-md">Seu orçamento</h2>
              {quote && <div className="bg-white text-surface-text-muted text-label px-2.5 py-1 rounded-full">Expira em {expiresInDays} dias</div>}
            </div>

            {!quote && (
              <div className="bg-white border border-surface-border rounded-2xl p-4.5 lg:p-6">
                <Selector label="Tamanho" options={SIZES} value={size} onChange={setSize} />
                <Selector label="Material" options={MATERIALS} value={material} onChange={setMaterial} />
                <Selector label="Complexidade" options={COMPLEXITIES} value={complexity} onChange={setComplexity} />
                {error && <p className="text-body-sm text-danger-500 mt-2">{error}</p>}
                <button
                  onClick={handleCalculate}
                  disabled={loading}
                  className="w-full mt-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-body-md py-3 rounded-md"
                >
                  {loading ? "Calculando..." : "Calcular orçamento"}
                </button>
              </div>
            )}

            {quote && (
              <>
                <div className="bg-white border border-surface-border rounded-2xl p-4.5 lg:p-6">
                  {/* Breakdown agregado (FR-024) — nunca detalha custo de geração/IA por tentativa individual */}
                  <Row label="Peça (tamanho/material/complexidade)" value={formatBrl(quote.basePriceBrl)} />
                  <Row label="Custo operacional" value={formatBrl(quote.operationalCostBrl)} />
                  <div className="flex justify-between pt-3.5">
                    <span className="font-bold text-body-lg text-surface-text">Total</span>
                    <span className="font-extrabold text-data-lg text-orange-500">{formatBrl(quote.priceBrl)}</span>
                  </div>
                </div>
                <button
                  onClick={() => navigate("/checkout")}
                  className="w-full mt-4.5 bg-orange-500 hover:bg-orange-600 text-white font-bold text-body-lg py-3.5 rounded-lg"
                >
                  Continuar para pagamento
                </button>
              </>
            )}
          </div>

          <div className="hidden lg:block bg-white border border-surface-border rounded-2xl p-6">
            <h3 className="font-display text-display-sm mb-3">Como calculamos seu orçamento</h3>
            <p className="text-body-md text-surface-text-muted mb-4">
              O preço combina o custo da peça (tamanho, material e complexidade escolhidos) com uma parcela de custo operacional, que
              cobre a infraestrutura de geração e produção — sem cobranças escondidas.
            </p>
            <p className="text-body-md text-surface-text-muted">
              O orçamento fica válido por 7 dias. Depois desse prazo, é só recalcular com os mesmos parâmetros.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-2.5 border-b border-surface-light last:border-b-0">
      <span className="text-body-md text-surface-text-muted">{label}</span>
      <span className="font-semibold text-body-md text-surface-text">{value}</span>
    </div>
  );
}

function Selector<T extends string>({
  label,
  options,
  value,
  onChange
}: {
  label: string;
  options: ReadonlyArray<{ key: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="mb-3.5 last:mb-0">
      <div className="text-label uppercase text-surface-text-muted mb-1.5">{label}</div>
      <div className="flex gap-1.5 flex-wrap">
        {options.map((opt) => (
          <button
            key={opt.key}
            onClick={() => onChange(opt.key)}
            className={`text-body-sm px-3 py-1.5 rounded-full border ${
              value === opt.key ? "border-orange-500 bg-orange-50 text-orange-600" : "border-surface-border text-surface-text-muted"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
