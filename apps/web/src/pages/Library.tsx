// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 7: BIBLIOTECA DE PEÇAS"
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { SiteHeader } from "@/components/SiteHeader";
import { Skeleton } from "@/components/ui/skeleton";

const CATEGORIES = ["todos", "pets", "família", "personagens", "objetos"];

type LibraryItem = { id: string; title: string; category: string | null; material: string | null; style: string | null; imageUrl: string };
type LibraryPage = { items: LibraryItem[]; total: number; page: number; pageSize: number };

export default function Library() {
  const [category, setCategory] = useState("todos");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["library", category, page],
    queryFn: () =>
      apiFetch<LibraryPage>(`/library?page=${page}${category !== "todos" ? `&category=${encodeURIComponent(category)}` : ""}`)
  });
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  function selectCategory(c: string) {
    setCategory(c);
    setPage(1);
  }

  return (
    <div className="min-h-screen bg-graphite-800">
      <SiteHeader />
      <main className="max-w-6xl mx-auto text-white px-4 lg:px-8 py-6 lg:py-14">
        <h2 className="font-display text-display-md mb-1">Biblioteca de peças</h2>
        <p className="text-body-lg text-graphite-200 mb-6 lg:max-w-lg">Inspire-se com peças reais de clientes, já impressas e entregues.</p>

        <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => selectCategory(c)}
              className={`flex-none capitalize text-body-sm font-semibold px-3.5 py-1.5 rounded-full border transition-colors ${
                category === c ? "border-orange-500 bg-graphite-600 text-orange-400" : "border-graphite-500 text-graphite-200"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {isLoading && <p className="text-body-md text-graphite-400">Carregando...</p>}

        {data && data.items.length === 0 && <p className="text-body-md text-graphite-400">Nenhuma peça encontrada nessa categoria ainda.</p>}

        {data && data.items.length > 0 && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {data.items.map((item) => (
                <LibraryTile key={item.id} item={item} />
              ))}
            </div>
            {data.total > data.pageSize && (
              <div className="flex items-center justify-between mt-6">
                <span className="text-body-sm text-graphite-300">
                  Página {data.page} de {totalPages} · {data.total} peça{data.total === 1 ? "" : "s"}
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
          </>
        )}
      </main>
    </div>
  );
}

function LibraryTile({ item }: { item: LibraryItem }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="aspect-square rounded-xl overflow-hidden bg-graphite-700 border border-graphite-600 relative group">
      {broken ? (
        <Skeleton label="peça" className="w-full h-full" />
      ) : (
        <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" onError={() => setBroken(true)} />
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2">
        <div className="text-body-sm font-semibold text-white truncate">{item.title}</div>
        {item.material && <div className="text-label text-graphite-200">{item.material}</div>}
      </div>
    </div>
  );
}
