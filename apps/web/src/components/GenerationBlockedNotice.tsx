// FR-002/FR-019 — exibido quando as duas gerações gratuitas (cartoon e
// preview 3D) já foram usadas. Não existe compra de crédito avulso na
// plataforma: o cliente segue com a última tentativa já aprovada, ou
// abandona o fluxo — nunca há um CTA de compra aqui.
export function GenerationBlockedNotice({ kind }: { kind: "cartoon" | "preview3d" }) {
  const label = kind === "cartoon" ? "de cartoon" : "de preview 3D";
  return (
    <div className="bg-[#2E2320] border border-[#5C3A1F] rounded-2xl p-4 mt-4">
      <div className="font-bold text-body-md text-orange-400 mb-1">Sua tentativa gratuita {label} já foi usada</div>
      <div className="text-body-sm text-graphite-200">
        Cada conta tem direito a uma geração gratuita de cada tipo. Você pode seguir com a última versão já aprovada ou tentar outra vez mais
        tarde — no momento não é possível gerar uma nova versão.
      </div>
    </div>
  );
}
