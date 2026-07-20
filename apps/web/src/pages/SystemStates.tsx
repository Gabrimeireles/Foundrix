// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 8: ESTADOS DE SISTEMA"
// Nota: o estado "sem créditos" do mockup original tinha um CTA de
// "comprar mais tentativas" — removido (FR-002/FR-019, sem compra de
// crédito avulso na plataforma). Copy alinhada à de GenerationBlockedNotice.
import { useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";

const TABS = [
  { key: "loading", label: "Gerando" },
  { key: "error", label: "Erro" },
  { key: "nocredits", label: "Sem créditos" },
  { key: "empty", label: "Vazio" }
] as const;

type StateKey = (typeof TABS)[number]["key"];

export default function SystemStates() {
  const [state, setState] = useState<StateKey>("loading");

  return (
    <div className="min-h-screen bg-graphite-800">
      <SiteHeader />
      <main className="max-w-2xl mx-auto text-white px-4 lg:px-8 py-6 lg:py-14">
        <h2 className="font-display text-display-md mb-5">Estados de sistema</h2>

        <div className="flex gap-1.5 bg-graphite-700 rounded-xl p-1 mb-6 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setState(t.key)}
              className={`flex-none px-3.5 py-2 rounded-lg text-body-sm font-bold transition-colors ${
                state === t.key ? "bg-orange-500 text-white" : "text-graphite-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {state === "loading" && (
          <div className="bg-graphite-700 border border-graphite-600 rounded-2xl p-8 text-center">
            <div className="w-10 h-10 rounded-full border-4 border-graphite-600 border-t-orange-500 mx-auto mb-4 animate-spin" />
            <div className="font-bold text-body-md text-white mb-1.5">Gerando seu modelo 3D...</div>
            <div className="text-body-sm text-graphite-300">Pode levar até 2 minutos. Avisamos quando ficar pronto.</div>
          </div>
        )}

        {state === "error" && (
          <div className="bg-graphite-700 border border-[#5C2A2A] rounded-2xl p-6 text-center">
            <div className="font-bold text-body-md text-danger-500 mb-1.5">Não conseguimos gerar dessa vez</div>
            <div className="text-body-sm text-graphite-300 mb-4">Sua tentativa não foi descontada. Tente outra foto.</div>
            <button className="w-full bg-danger-500 hover:opacity-90 text-white font-bold text-body-sm py-2.5 rounded-md transition-opacity">
              Tentar novamente
            </button>
          </div>
        )}

        {state === "nocredits" && (
          <div className="bg-[#2E2320] border border-[#5C3A1F] rounded-2xl p-6 text-center">
            <div className="font-bold text-body-md text-orange-400 mb-1.5">Sua tentativa gratuita já foi usada</div>
            <div className="text-body-sm text-graphite-200">
              Cada conta tem direito a uma geração gratuita de cada tipo. Você pode seguir com a última versão já aprovada ou tentar
              outra vez mais tarde — no momento não é possível gerar uma nova versão.
            </div>
          </div>
        )}

        {state === "empty" && (
          <div className="bg-graphite-700 border border-graphite-600 rounded-2xl p-6 text-center">
            <div className="font-bold text-body-md text-white mb-1.5">Nada por aqui ainda</div>
            <div className="text-body-sm text-graphite-300 mb-4">Você ainda não fez nenhum pedido.</div>
            <a href="/studio" className="inline-block bg-orange-500 hover:bg-orange-600 text-white font-bold text-body-sm py-2.5 px-5 rounded-md">
              Enviar minha foto
            </a>
          </div>
        )}
      </main>
    </div>
  );
}
