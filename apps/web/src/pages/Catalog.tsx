// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 6: CATÁLOGO (light surface)"
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { SiteHeader } from "@/components/SiteHeader";

type StoreProduct = {
  id: string;
  name: string;
  description: string | null;
  priceBrl: string;
  imageUrl: string | null;
  marketplaceUrl: string;
};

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
  const { data: products, isLoading } = useQuery({
    queryKey: ["store-products"],
    queryFn: () => apiFetch<StoreProduct[]>("/store/products")
  });

  return (
    <div className="min-h-screen bg-surface-light">
      <SiteHeader />
      <main className="max-w-6xl mx-auto text-surface-text px-4 lg:px-8 py-6 lg:py-14">
        <h2 className="font-display text-display-md mb-1">Catálogo</h2>
        <p className="text-body-lg text-surface-text-muted mb-7 lg:max-w-lg">
          Peças prontas, mesmo DNA da sua personalizada. Compra feita direto no marketplace — sem carrinho por aqui.
        </p>

        {isLoading && <p className="text-body-md text-surface-text-muted">Carregando...</p>}

        {products && products.length === 0 && <p className="text-body-md text-surface-text-muted">Nenhum produto disponível no momento.</p>}

        {products && products.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map((p) => (
              <div key={p.id} className="bg-white border border-surface-border rounded-2xl p-3.5 flex flex-col">
                <div className="aspect-square rounded-lg mb-2.5 bg-[repeating-linear-gradient(45deg,#F0EEE9_0_10px,#E4E1DA_10px_20px)] flex items-center justify-center text-body-sm text-surface-text-muted overflow-hidden">
                  {p.imageUrl ? <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" /> : "produto"}
                </div>
                <div className="font-bold text-body-sm text-surface-text mb-0.5 line-clamp-2">{p.name}</div>
                <div className="font-bold text-body-sm text-orange-500 mb-3">{formatBrl(p.priceBrl)}</div>
                <button
                  onClick={() => handleBuyClick(p)}
                  className="mt-auto bg-orange-500 hover:bg-orange-600 text-white font-bold text-body-sm py-2.5 rounded-md transition-colors"
                >
                  Comprar
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
