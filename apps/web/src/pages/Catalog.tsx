// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 6: CATÁLOGO (light surface)"
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { SiteHeader } from "@/components/SiteHeader";
import { ProductCard } from "@/components/domain/ProductCard";

type StoreProduct = {
  id: string;
  name: string;
  description: string | null;
  priceBrl: string;
  imageUrl: string | null;
  marketplaceUrl: string;
};
type StoreProductsPage = { products: StoreProduct[]; total: number; page: number; pageSize: number };

function formatBrl(value: string): string {
  return Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * FR-013 — clique é melhor esforço e NUNCA bloqueia o redirecionamento:
 * a nova aba abre com `marketplaceUrl` independentemente da resposta
 * (ou até de uma falha) desta chamada de registro.
 */
function handleBuyClick(product: StoreProduct) {
  apiFetch(`/store/products/${product.id}/click`, { method: "POST" }).catch(() => {});
  window.open(product.marketplaceUrl, "_blank", "noopener,noreferrer");
}

export default function Catalog() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ["store-products", page],
    queryFn: () => apiFetch<StoreProductsPage>(`/store/products?page=${page}`)
  });
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="min-h-screen bg-surface-light">
      <SiteHeader />
      <main className="max-w-6xl mx-auto text-surface-text px-4 lg:px-8 py-6 lg:py-14">
        <h2 className="font-display text-display-md mb-1">Catálogo</h2>
        <p className="text-body-lg text-surface-text-muted mb-7 lg:max-w-lg">
          Peças prontas, mesmo DNA da sua personalizada. Compra feita direto no marketplace — sem carrinho por aqui.
        </p>

        {isLoading && <p className="text-body-md text-surface-text-muted">Carregando...</p>}

        {data && data.products.length === 0 && <p className="text-body-md text-surface-text-muted">Nenhum produto disponível no momento.</p>}

        {data && data.products.length > 0 && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {data.products.map((p) => (
                <ProductCard key={p.id} name={p.name} price={formatBrl(p.priceBrl)} imageUrl={p.imageUrl} onBuy={() => handleBuyClick(p)} />
              ))}
            </div>
            {data.total > data.pageSize && (
              <div className="flex items-center justify-between mt-6">
                <span className="text-body-sm text-surface-text-muted">
                  Página {data.page} de {totalPages} · {data.total} produto{data.total === 1 ? "" : "s"}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="border border-surface-border text-surface-text text-body-sm font-semibold px-3 py-1.5 rounded-md disabled:opacity-40"
                  >
                    Anterior
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="border border-surface-border text-surface-text text-body-sm font-semibold px-3 py-1.5 rounded-md disabled:opacity-40"
                  >
                    Próxima
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
