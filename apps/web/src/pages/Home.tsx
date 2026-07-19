// Landing page do Site — apresenta a Foundrix e leva pro Studio (a função
// de foto → cartoon → 3D). Antes disso, "/" abria direto a tela de upload
// do Studio; agora essa tela mora em /studio.
import { Link } from "react-router-dom";
import { BrandMark } from "@/components/BrandMark";

const VALUE_PROPS = [
  {
    title: "Personalização com IA",
    desc: "Sua foto vira uma versão cartoon exclusiva em segundos, em um dos estilos da casa."
  },
  {
    title: "Preview 3D interativo",
    desc: "Gire e dê zoom no modelo antes de decidir — sem compromisso até o orçamento."
  },
  {
    title: "Impressão de verdade",
    desc: "Peça física, impressa em 3D no Brasil, com orçamento automático por tamanho e material."
  },
  {
    title: "Acompanhe cada etapa",
    desc: "Do preview até a entrega, você recebe notificação a cada mudança de status do pedido."
  }
];

const STEPS = [
  { n: 1, title: "Foto", desc: "Uma selfie ou foto de corpo inteiro" },
  { n: 2, title: "Cartoon", desc: "Estilo ilustrado, gerado em segundos" },
  { n: 3, title: "Peça física", desc: "Impressa em 3D e enviada até você" }
];

export default function Home() {
  return (
    <div className="min-h-screen bg-graphite-800 text-white">
      <header className="fx-hex border-b border-graphite-600">
        <nav className="max-w-6xl mx-auto flex items-center justify-between px-4 lg:px-8 py-3.5">
          <BrandMark />
          <div className="hidden sm:flex items-center gap-6 text-body-sm text-graphite-200">
            <Link to="/biblioteca" className="hover:text-white">
              Biblioteca
            </Link>
            <Link to="/loja" className="hover:text-white">
              Loja
            </Link>
            <Link
              to="/studio"
              className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-4 py-2 rounded-md transition-colors"
            >
              Ir para o Studio
            </Link>
          </div>
          <Link
            to="/studio"
            className="sm:hidden bg-orange-500 hover:bg-orange-600 text-white font-bold text-body-sm px-3 py-2 rounded-md"
          >
            Studio
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 lg:px-8 py-14 lg:py-24 grid lg:grid-cols-2 gap-10 items-center">
        <div>
          <div className="inline-flex items-center gap-2 bg-graphite-600 text-orange-400 text-label px-3 py-1.5 rounded-full mb-5">
            <span className="w-1.5 h-1.5 bg-orange-500 rotate-45" />
            Prévia fiel · Impressão nacional
          </div>
          <h1 className="font-display text-display-lg lg:text-[40px] lg:leading-[1.15] mb-4">Sua foto vira uma peça de verdade</h1>
          <p className="text-body-lg text-graphite-200 mb-8 max-w-lg">
            A Foundrix transforma uma foto sua em uma peça de impressão 3D personalizada — do cartoon gerado por IA até a peça física na
            sua casa. Comece pelo Studio, sem cadastro nenhum.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              to="/studio"
              className="text-center bg-orange-500 hover:bg-orange-600 text-white font-bold text-body-lg px-6 py-3.5 rounded-lg shadow-cta transition-colors"
            >
              Começar no Studio
            </Link>
            <Link
              to="/biblioteca"
              className="text-center border border-graphite-500 text-white font-bold text-body-lg px-6 py-3.5 rounded-lg"
            >
              Ver biblioteca de peças
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
          {STEPS.map((s) => (
            <div key={s.n} className="bg-graphite-700 border border-graphite-600 rounded-lg p-4 flex gap-3.5 items-center">
              <div className="w-14 h-14 lg:w-16 lg:h-16 rounded-md flex-none bg-[repeating-linear-gradient(45deg,theme(colors.graphite.600)_0_8px,theme(colors.graphite.700)_8px_16px)]" />
              <div>
                <div className="font-bold text-body-md text-white">
                  {s.n}. {s.title}
                </div>
                <div className="text-body-sm text-graphite-200">{s.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Value props */}
      <section className="max-w-6xl mx-auto px-4 lg:px-8 pb-16 lg:pb-24">
        <h2 className="font-display text-display-sm lg:text-display-md mb-6 lg:mb-8">O que a Foundrix faz por você</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {VALUE_PROPS.map((v) => (
            <div key={v.title} className="bg-graphite-700 border border-graphite-600 rounded-lg p-5">
              <div className="font-bold text-body-lg text-white mb-1.5">{v.title}</div>
              <div className="text-body-sm text-graphite-200">{v.desc}</div>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-graphite-600">
        <div className="max-w-6xl mx-auto px-4 lg:px-8 py-8">
          <BrandMark withTagline />
        </div>
      </footer>
    </div>
  );
}
