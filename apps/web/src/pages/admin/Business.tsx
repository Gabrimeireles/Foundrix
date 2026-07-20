// Referência visual: design-reference/Foundrix - Admin Desktop.dc.html -> comentário "NEGÓCIO"
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { AdminShell } from "@/components/admin/AdminShell";

type FunnelMonth = { month: string; cartoon: number; preview3d: number; quote: number; order: number; payment: number };
type PricingConfigRow = { id: string; closedOrdersCount: number; avgCostPerSaleBrl: string; computedAt: string };
type CostPerSale = { vigente: PricingConfigRow | null; historico: PricingConfigRow[] };
type RevenueByChannel = { studio: { revenueBrl: number }; catalog: { clicks: number; revenueBrl: null } };
type RecallRow = { label: string; sent: number; opened: number; recovered: number; revenueBrl: number };
type QuotePricingRule = { id: string; kind: "SIZE_MULTIPLIER" | "MATERIAL_BASE_BRL" | "COMPLEXITY_MULTIPLIER"; key: string; value: string };

const PRICING_KIND_LABELS: Record<QuotePricingRule["kind"], string> = {
  SIZE_MULTIPLIER: "Multiplicador por tamanho",
  MATERIAL_BASE_BRL: "Preço base por material (R$)",
  COMPLEXITY_MULTIPLIER: "Multiplicador por complexidade"
};

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function AdminBusiness() {
  const { data: funnel } = useQuery({ queryKey: ["admin-funnel"], queryFn: () => apiFetch<FunnelMonth[]>("/admin/business/funnel") });
  const { data: costPerSale } = useQuery({ queryKey: ["admin-cost-per-sale"], queryFn: () => apiFetch<CostPerSale>("/admin/business/cost-per-sale") });
  const { data: revenue } = useQuery({ queryKey: ["admin-revenue"], queryFn: () => apiFetch<RevenueByChannel>("/admin/business/revenue-by-channel") });
  const { data: recall } = useQuery({ queryKey: ["admin-recall-effectiveness"], queryFn: () => apiFetch<RecallRow[]>("/admin/recall/effectiveness") });
  const { data: pricingRules } = useQuery({ queryKey: ["admin-quote-pricing"], queryFn: () => apiFetch<QuotePricingRule[]>("/admin/business/quote-pricing") });

  const latestMonth = funnel && funnel.length > 0 ? funnel[funnel.length - 1] : null;
  const recallRevenue = recall?.reduce((sum, r) => sum + r.revenueBrl, 0) ?? 0;

  const queryClient = useQueryClient();
  const updatePricingRule = useMutation({
    mutationFn: ({ id, value }: { id: string; value: number }) => apiFetch(`/admin/business/quote-pricing/${id}`, { method: "PATCH", body: { value } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-quote-pricing"] })
  });

  const rulesByKind = (pricingRules ?? []).reduce<Record<string, QuotePricingRule[]>>((acc, rule) => {
    (acc[rule.kind] ??= []).push(rule);
    return acc;
  }, {});

  return (
    <AdminShell mode="negocio" title="Negócio">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        <Kpi label="Receita confirmada (Studio)" value={revenue ? formatBrl(revenue.studio.revenueBrl) : "..."} />
        <Kpi label="Custo por venda (vigente)" value={costPerSale?.vigente ? formatBrl(Number(costPerSale.vigente.avgCostPerSaleBrl)) : "—"} />
        <Kpi label="Cliques no catálogo" value={String(revenue?.catalog.clicks ?? "...")} />
        <Kpi label="Recall recuperado" value={formatBrl(recallRevenue)} color="#FF8A3D" />
      </div>

      <div className="bg-graphite-800 border border-graphite-600 rounded-2xl p-4.5 mb-4">
        <div className="font-bold text-body-sm mb-1">Motor de orçamento — custos e multiplicadores</div>
        <p className="text-body-sm text-graphite-400 mb-3.5">
          Base do cálculo automático (FR-004): preço = material × tamanho × complexidade + custo operacional vigente. Editar aqui muda o
          próximo orçamento gerado — não afeta orçamentos já emitidos.
        </p>
        <div className="grid md:grid-cols-3 gap-4">
          {(Object.keys(PRICING_KIND_LABELS) as QuotePricingRule["kind"][]).map((kind) => (
            <div key={kind}>
              <div className="text-label uppercase text-graphite-400 mb-2">{PRICING_KIND_LABELS[kind]}</div>
              <div className="flex flex-col gap-2">
                {(rulesByKind[kind] ?? []).map((rule) => (
                  <PricingRuleRow key={rule.id} rule={rule} onSave={(value) => updatePricingRule.mutate({ id: rule.id, value })} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-graphite-800 border border-graphite-600 rounded-2xl p-4.5 mb-4">
        <div className="font-bold text-body-sm mb-3.5">Funil de conversão {latestMonth ? `— ${latestMonth.month}` : ""}</div>
        {latestMonth ? (
          <div className="flex flex-col gap-2.5">
            <FunnelBar label="Fotos → Cartoon" value={latestMonth.cartoon} max={latestMonth.cartoon || 1} />
            <FunnelBar label="Preview 3D" value={latestMonth.preview3d} max={latestMonth.cartoon || 1} />
            <FunnelBar label="Orçamento gerado" value={latestMonth.quote} max={latestMonth.cartoon || 1} />
            <FunnelBar label="Pedido criado" value={latestMonth.order} max={latestMonth.cartoon || 1} />
            <FunnelBar label="Pagamento confirmado" value={latestMonth.payment} max={latestMonth.cartoon || 1} />
          </div>
        ) : (
          <p className="text-body-sm text-graphite-400">Sem dados ainda neste período.</p>
        )}
      </div>

      <div className="bg-graphite-800 border border-graphite-600 rounded-2xl overflow-hidden mb-4">
        <div className="px-4.5 py-3.5 border-b border-graphite-600 font-bold text-body-sm">Efetividade de recall</div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-graphite-700">
                <th className="text-left px-4.5 py-2.5 text-label text-graphite-300 font-bold">Janela</th>
                <th className="text-right px-4.5 py-2.5 text-label text-graphite-300 font-bold">Enviados</th>
                <th className="text-right px-4.5 py-2.5 text-label text-graphite-300 font-bold">Abertura</th>
                <th className="text-right px-4.5 py-2.5 text-label text-graphite-300 font-bold">Recuperados</th>
                <th className="text-right px-4.5 py-2.5 text-label text-graphite-300 font-bold">Receita</th>
              </tr>
            </thead>
            <tbody>
              {recall?.map((r) => (
                <tr key={r.label} className="border-t border-graphite-600">
                  <td className="px-4.5 py-2.5 text-body-sm text-white font-semibold">{r.label}</td>
                  <td className="px-4.5 py-2.5 text-body-sm text-graphite-300 text-right">{r.sent}</td>
                  <td className="px-4.5 py-2.5 text-body-sm text-graphite-300 text-right">
                    {r.sent > 0 ? `${Math.round((r.opened / r.sent) * 100)}%` : "—"}
                  </td>
                  <td className="px-4.5 py-2.5 text-body-sm text-graphite-300 text-right">{r.recovered}</td>
                  <td className="px-4.5 py-2.5 text-body-sm text-orange-400 font-bold text-right">{formatBrl(r.revenueBrl)}</td>
                </tr>
              ))}
              {recall && recall.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4.5 py-3 text-body-sm text-graphite-400">
                    Nenhum recall disparado ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-graphite-800 border border-graphite-600 rounded-2xl p-4.5">
        <div className="font-bold text-body-sm mb-3.5">Custo por venda — histórico</div>
        <div className="flex flex-col gap-1.5">
          {costPerSale?.historico.map((row) => (
            <div key={row.id} className="flex justify-between text-body-sm">
              <span className="text-graphite-300">
                {new Date(row.computedAt).toLocaleDateString("pt-BR", { month: "short", year: "numeric" })}
                {row.id === costPerSale.vigente?.id && <span className="text-orange-400 font-bold"> · vigente</span>}
              </span>
              <span className="text-white font-semibold">{formatBrl(Number(row.avgCostPerSaleBrl))}</span>
            </div>
          ))}
          {costPerSale && costPerSale.historico.length === 0 && <p className="text-body-sm text-graphite-400">Sem histórico ainda.</p>}
        </div>
      </div>
    </AdminShell>
  );
}

function PricingRuleRow({ rule, onSave }: { rule: QuotePricingRule; onSave: (value: number) => void }) {
  const [value, setValue] = useState(rule.value);
  return (
    <div className="flex items-center gap-2 bg-graphite-700 rounded-lg px-3 py-2">
      <span className="flex-1 text-body-sm text-white font-semibold">{rule.key}</span>
      <input
        type="number"
        min={0.01}
        step="0.01"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-20 bg-graphite-800 border border-graphite-500 rounded-md px-2 py-1 text-body-sm text-white"
      />
      <button onClick={() => onSave(Number(value))} className="text-body-sm font-bold text-orange-400">
        Salvar
      </button>
    </div>
  );
}

function FunnelBar({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <span className="text-body-sm text-graphite-300 w-40 flex-none">{label}</span>
      <div className="flex-1 h-5 bg-graphite-700 rounded-md overflow-hidden">
        <div className="h-full bg-orange-500 rounded-md" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-body-sm font-bold text-white w-12 text-right flex-none">{value}</span>
    </div>
  );
}

function Kpi({ label, value, color = "#fff" }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-graphite-800 border border-graphite-600 rounded-xl p-4">
      <div className="text-label text-graphite-300">{label}</div>
      <div className="font-extrabold text-display-sm mt-1.5" style={{ color }}>
        {value}
      </div>
    </div>
  );
}
