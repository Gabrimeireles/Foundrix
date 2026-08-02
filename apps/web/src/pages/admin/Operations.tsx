// Referência visual: design-reference/Foundrix - Admin Desktop.dc.html -> comentário "OPERAÇÃO"
import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/domain/StatusBadge";

type QueueOrder = {
  id: string;
  status: string;
  createdAt: string;
  quote: { size: string; material: string; complexity: string };
  user: { email: string };
};
type FlaggedAttempt = { id: string; flagReason: string | null; createdAt: string };
type ProductionQueue = {
  orders: QueueOrder[];
  total: number;
  page: number;
  pageSize: number;
  countsByStatus: Record<string, number>;
  flaggedGenerationAttempts: FlaggedAttempt[];
};
type CatalogProduct = { id: string; name: string; stock: number; marketplaceUrl: string };
type CatalogPage = { products: CatalogProduct[]; total: number; page: number; pageSize: number };

const STATUS_LABELS: Record<string, string> = {
  QUOTE_APPROVED: "Orçamento aprovado",
  IN_PRODUCTION: "Em produção",
  PRINTED: "Impresso",
  SHIPPED_OR_READY: "Enviado",
  DELIVERED: "Entregue"
};
const STATUS_FILTERS = ["QUOTE_APPROVED", "IN_PRODUCTION", "PRINTED", "SHIPPED_OR_READY"] as const;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

export default function AdminOperations() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [catalogPage, setCatalogPage] = useState(1);

  const { data: queue, isLoading } = useQuery({
    queryKey: ["admin-production-queue", statusFilter, page],
    queryFn: () =>
      apiFetch<ProductionQueue>(
        `/admin/operations/production-queue?page=${page}${statusFilter ? `&status=${statusFilter}` : ""}`
      )
  });
  const { data: catalog } = useQuery({
    queryKey: ["admin-catalog", catalogPage],
    queryFn: () => apiFetch<CatalogPage>(`/admin/operations/catalog?page=${catalogPage}`)
  });
  const catalogTotalPages = catalog ? Math.max(1, Math.ceil(catalog.total / catalog.pageSize)) : 1;

  function selectFilter(status: string | null) {
    setStatusFilter(status);
    setPage(1);
  }

  const totalInQueue = queue ? Object.values(queue.countsByStatus).reduce((sum, n) => sum + n, 0) : 0;
  const totalPages = queue ? Math.max(1, Math.ceil(queue.total / queue.pageSize)) : 1;

  const decide = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approve" | "reject" }) =>
      apiFetch(`/admin/operations/generation/${id}/${action}`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-production-queue"] })
  });

  const updateStock = useMutation({
    mutationFn: ({ id, stock }: { id: string; stock: number }) =>
      apiFetch(`/admin/operations/catalog/${id}`, { method: "PATCH", body: { stock } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-catalog"] })
  });

  return (
    <AdminShell mode="operacao" title="Operação">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        <Kpi label="Pedidos em fila (total)" value={String(queue ? totalInQueue : isLoading ? "..." : 0)} />
        <Kpi label="Modelos pendentes de aprovação" value={String(queue?.flaggedGenerationAttempts.length ?? (isLoading ? "..." : 0))} color={queue?.flaggedGenerationAttempts.length ? "#F0837E" : "#fff"} />
      </div>

      <div className="grid lg:grid-cols-[1.4fr,1fr] gap-4">
        <div className="bg-graphite-800 border border-graphite-600 rounded-2xl overflow-hidden">
          <div className="px-4.5 py-3.5 border-b border-graphite-600 font-bold text-body-sm flex items-center justify-between flex-wrap gap-2">
            <span>Fila de produção</span>
            <div className="flex gap-1.5 flex-wrap">
              <FilterTab label={`Todos (${totalInQueue})`} active={statusFilter === null} onClick={() => selectFilter(null)} />
              {STATUS_FILTERS.map((s) => (
                <FilterTab key={s} label={`${STATUS_LABELS[s]} (${queue?.countsByStatus[s] ?? 0})`} active={statusFilter === s} onClick={() => selectFilter(s)} />
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-graphite-700">
                  <Th>Pedido</Th>
                  <Th>Peça</Th>
                  <Th>Cliente</Th>
                  <Th>Criado em</Th>
                  <Th align="right">Status</Th>
                </tr>
              </thead>
              <tbody>
                {queue?.orders.map((o) => (
                  <tr key={o.id} className="border-t border-graphite-600">
                    <Td className="font-semibold text-white">#{o.id.slice(0, 8)}</Td>
                    <Td>
                      {o.quote.size} · {o.quote.material} · {o.quote.complexity}
                    </Td>
                    <Td>{o.user.email}</Td>
                    <Td>{formatDate(o.createdAt)}</Td>
                    <Td align="right">
                      <StatusBadge status={o.status} />
                    </Td>
                  </tr>
                ))}
                {queue && queue.orders.length === 0 && (
                  <tr>
                    <Td colSpan={5}>Nenhum pedido nesse filtro no momento.</Td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {queue && queue.total > queue.pageSize && (
            <div className="flex items-center justify-between px-4.5 py-3 border-t border-graphite-600">
              <span className="text-body-sm text-graphite-300">
                Página {queue.page} de {totalPages} · {queue.total} pedido{queue.total === 1 ? "" : "s"}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="border border-graphite-500 text-white text-body-sm font-semibold px-3 py-1.5 rounded-md disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="border border-graphite-500 text-white text-body-sm font-semibold px-3 py-1.5 rounded-md disabled:opacity-40"
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="bg-graphite-800 border border-graphite-600 rounded-2xl p-4.5">
          <div className="font-bold text-body-sm mb-3.5">Modelos pendentes de aprovação</div>
          <div className="flex flex-col gap-2.5">
            {queue?.flaggedGenerationAttempts.map((a) => (
              <div key={a.id} className="bg-graphite-700 rounded-lg p-3">
                <div className="text-body-sm text-white font-semibold mb-0.5">#{a.id.slice(0, 8)}</div>
                <div className="text-body-sm text-graphite-300 mb-2.5">{a.flagReason ?? "Sinalizado para revisão manual"}</div>
                <div className="flex gap-2">
                  <button
                    onClick={() => decide.mutate({ id: a.id, action: "approve" })}
                    disabled={decide.isPending}
                    className="flex-1 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-body-sm py-2 rounded-md"
                  >
                    Aprovar
                  </button>
                  <button
                    onClick={() => decide.mutate({ id: a.id, action: "reject" })}
                    disabled={decide.isPending}
                    className="flex-1 border border-graphite-500 text-white font-bold text-body-sm py-2 rounded-md"
                  >
                    Rejeitar
                  </button>
                </div>
              </div>
            ))}
            {queue && queue.flaggedGenerationAttempts.length === 0 && (
              <p className="text-body-sm text-graphite-400">Nada pendente de revisão.</p>
            )}
          </div>
        </div>
      </div>

      {catalog && catalog.products.length > 0 && (
        <div className="bg-graphite-800 border border-graphite-600 rounded-2xl p-4.5 mt-4">
          <div className="font-bold text-body-sm mb-3.5">Disponibilidade do catálogo</div>
          <div className="flex flex-col gap-2">
            {catalog.products.map((p) => (
              <CatalogRow key={p.id} product={p} onSave={(stock) => updateStock.mutate({ id: p.id, stock })} />
            ))}
          </div>
          {catalog.total > catalog.pageSize && (
            <div className="flex items-center justify-between pt-3.5 mt-1">
              <span className="text-body-sm text-graphite-300">
                Página {catalog.page} de {catalogTotalPages} · {catalog.total} produto{catalog.total === 1 ? "" : "s"}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}
                  disabled={catalogPage <= 1}
                  className="border border-graphite-500 text-white text-body-sm font-semibold px-3 py-1.5 rounded-md disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  onClick={() => setCatalogPage((p) => Math.min(catalogTotalPages, p + 1))}
                  disabled={catalogPage >= catalogTotalPages}
                  className="border border-graphite-500 text-white text-body-sm font-semibold px-3 py-1.5 rounded-md disabled:opacity-40"
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}

function CatalogRow({ product, onSave }: { product: CatalogProduct; onSave: (stock: number) => void }) {
  const [stock, setStock] = useState(product.stock);
  return (
    <div className="flex items-center gap-3 bg-graphite-700 rounded-lg px-3.5 py-2.5">
      <span className="flex-1 text-body-sm text-white font-semibold">{product.name}</span>
      <input
        type="number"
        min={0}
        value={stock}
        onChange={(e) => setStock(Number(e.target.value))}
        className="w-20 bg-graphite-800 border border-graphite-500 rounded-md px-2 py-1 text-body-sm text-white"
      />
      <button onClick={() => onSave(stock)} className="text-body-sm font-bold text-orange-400">
        Salvar
      </button>
    </div>
  );
}

function FilterTab({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`text-label font-bold px-2.5 py-1.5 rounded-full border transition-colors whitespace-nowrap ${
        active ? "border-orange-500 bg-graphite-600 text-orange-300" : "border-graphite-600 text-graphite-300"
      }`}
    >
      {label}
    </button>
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

function Th({ children, align = "left" }: { children: ReactNode; align?: "left" | "right" }) {
  return <th className={`${align === "right" ? "text-right" : "text-left"} px-4.5 py-2.5 text-label text-graphite-300 font-bold`}>{children}</th>;
}

function Td({ children, align = "left", className = "", colSpan }: { children: ReactNode; align?: "left" | "right"; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={`${align === "right" ? "text-right" : "text-left"} px-4.5 py-2.5 text-body-sm text-graphite-300 ${className}`}>
      {children}
    </td>
  );
}
