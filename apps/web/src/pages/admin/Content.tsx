// Modo "Conteúdo" — publicar produtos no catálogo (Loja) e peças na biblioteca.
// Adição intencional sobre o design de referência (ui_kits/admin-desktop):
// não existia telas de operação/negócio pra isso, só edição de estoque já
// existente — aqui cobrimos a criação de verdade.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { AdminShell } from "@/components/admin/AdminShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type StoreProduct = { id: string; name: string; priceBrl: string };
type StoreProductsPage = { products: StoreProduct[]; total: number };
type LibraryItem = { id: string; title: string; category: string | null };
type LibraryPage = { items: LibraryItem[]; total: number };

function formatBrl(value: string): string {
  return Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function AdminContent() {
  const queryClient = useQueryClient();
  const { data: products } = useQuery({
    queryKey: ["admin-content-products"],
    queryFn: () => apiFetch<StoreProductsPage>("/admin/content/products")
  });
  const { data: library } = useQuery({
    queryKey: ["admin-content-library"],
    queryFn: () => apiFetch<LibraryPage>("/admin/content/library")
  });

  const createProduct = useMutation({
    mutationFn: (body: { name: string; priceBrl: number; marketplaceUrl: string; imageUrl?: string }) =>
      apiFetch("/admin/content/products", { method: "POST", body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-content-products"] })
  });
  const createLibraryItem = useMutation({
    mutationFn: (body: { title: string; category?: string; imageUrl: string }) => apiFetch("/admin/content/library", { method: "POST", body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-content-library"] })
  });

  return (
    <AdminShell mode="conteudo" title="Conteúdo">
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-graphite-800 border border-graphite-600 rounded-2xl overflow-hidden">
          <div className="px-4.5 py-3.5 border-b border-graphite-600 flex items-center justify-between">
            <span className="font-bold text-body-sm">Catálogo (Loja)</span>
            <Badge tone="neutral">{products?.total ?? 0} itens</Badge>
          </div>
          <table className="w-full">
            <thead>
              <tr className="bg-graphite-700">
                <th className="text-left px-4.5 py-2.5 text-label text-graphite-300 font-bold">Produto</th>
                <th className="text-right px-4.5 py-2.5 text-label text-graphite-300 font-bold">Preço</th>
              </tr>
            </thead>
            <tbody>
              {products?.products.map((p) => (
                <tr key={p.id} className="border-t border-graphite-600">
                  <td className="px-4.5 py-2.5 text-body-sm text-white font-semibold">{p.name}</td>
                  <td className="px-4.5 py-2.5 text-body-sm text-orange-400 font-bold text-right">{formatBrl(p.priceBrl)}</td>
                </tr>
              ))}
              {products && products.products.length === 0 && (
                <tr>
                  <td colSpan={2} className="px-4.5 py-3 text-body-sm text-graphite-400">
                    Nenhum produto publicado ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <NewProductForm onCreate={(body) => createProduct.mutate(body)} pending={createProduct.isPending} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mt-4">
        <div className="bg-graphite-800 border border-graphite-600 rounded-2xl overflow-hidden">
          <div className="px-4.5 py-3.5 border-b border-graphite-600 flex items-center justify-between">
            <span className="font-bold text-body-sm">Biblioteca de impressões</span>
            <Badge tone="neutral">{library?.total ?? 0} itens</Badge>
          </div>
          <table className="w-full">
            <thead>
              <tr className="bg-graphite-700">
                <th className="text-left px-4.5 py-2.5 text-label text-graphite-300 font-bold">Peça</th>
                <th className="text-left px-4.5 py-2.5 text-label text-graphite-300 font-bold">Categoria</th>
              </tr>
            </thead>
            <tbody>
              {library?.items.map((i) => (
                <tr key={i.id} className="border-t border-graphite-600">
                  <td className="px-4.5 py-2.5 text-body-sm text-white font-semibold">{i.title}</td>
                  <td className="px-4.5 py-2.5 text-body-sm text-graphite-300 capitalize">{i.category ?? "—"}</td>
                </tr>
              ))}
              {library && library.items.length === 0 && (
                <tr>
                  <td colSpan={2} className="px-4.5 py-3 text-body-sm text-graphite-400">
                    Nenhuma peça publicada ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <NewLibraryItemForm onCreate={(body) => createLibraryItem.mutate(body)} pending={createLibraryItem.isPending} />
      </div>
    </AdminShell>
  );
}

function NewProductForm({
  onCreate,
  pending
}: {
  onCreate: (body: { name: string; priceBrl: number; marketplaceUrl: string; imageUrl?: string }) => void;
  pending: boolean;
}) {
  const [name, setName] = useState("");
  const [priceBrl, setPriceBrl] = useState("");
  const [marketplaceUrl, setMarketplaceUrl] = useState("");

  function submit() {
    onCreate({ name, priceBrl: Number(priceBrl), marketplaceUrl });
    setName("");
    setPriceBrl("");
    setMarketplaceUrl("");
  }

  return (
    <div className="bg-graphite-800 border border-graphite-600 rounded-2xl p-4.5">
      <div className="font-bold text-body-sm mb-3.5">Adicionar produto ao catálogo</div>
      <div className="flex flex-col gap-2.5">
        <Input label="Nome do produto" placeholder="Ex.: Vaso geométrico P" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="flex gap-2.5">
          <Input label="Preço (R$)" type="number" min={0.01} step="0.01" placeholder="89,90" value={priceBrl} onChange={(e) => setPriceBrl(e.target.value)} />
          <Input label="Link do marketplace" placeholder="https://..." value={marketplaceUrl} onChange={(e) => setMarketplaceUrl(e.target.value)} />
        </div>
        <Button
          className="mt-1 justify-center"
          disabled={pending || !name || !priceBrl || !marketplaceUrl}
          onClick={submit}
        >
          Publicar produto
        </Button>
      </div>
    </div>
  );
}

function NewLibraryItemForm({
  onCreate,
  pending
}: {
  onCreate: (body: { title: string; category?: string; imageUrl: string }) => void;
  pending: boolean;
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  function submit() {
    onCreate({ title, category: category || undefined, imageUrl });
    setTitle("");
    setCategory("");
    setImageUrl("");
  }

  return (
    <div className="bg-graphite-800 border border-graphite-600 rounded-2xl p-4.5">
      <div className="font-bold text-body-sm mb-3.5">Adicionar peça à biblioteca</div>
      <div className="flex flex-col gap-2.5">
        <Input label="Título da peça" placeholder="Ex.: Cartoon de família — Ana P." value={title} onChange={(e) => setTitle(e.target.value)} />
        <Input label="Categoria" placeholder="pets · família · personagens · objetos" value={category} onChange={(e) => setCategory(e.target.value)} />
        <Input label="URL da imagem" placeholder="https://..." value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
        <Button className="mt-1 justify-center" disabled={pending || !title || !imageUrl} onClick={submit}>
          Publicar na biblioteca
        </Button>
      </div>
    </div>
  );
}
