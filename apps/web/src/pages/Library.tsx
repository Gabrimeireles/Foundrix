// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 7: BIBLIOTECA DE PEÇAS"
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { SiteHeader } from "@/components/SiteHeader";

const CATEGORIES = ["todos", "pets", "família", "personagens", "objetos"];

type LibraryItem = { id: string; title: string; category: string | null; material: string | null; style: string | null; imageUrl: string };

export default function Library() {
  const [category, setCategory] = useState("todos");

  const { data: items, isLoading } = useQuery({
    queryKey: ["library", category],
    queryFn: () => apiFetch<LibraryItem[]>(`/library${category !== "todos" ? `?category=${encodeURIComponent(category)}` : ""}`)
  });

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
              onClick={() => setCategory(c)}
              className={`flex-none capitalize text-body-sm font-semibold px-3.5 py-1.5 rounded-full border transition-colors ${
                category === c ? "border-orange-500 bg-graphite-600 text-orange-400" : "border-graphite-500 text-graphite-200"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {isLoading && <p className="text-body-md text-graphite-400">Carregando...</p>}

        {items && items.length === 0 && <p className="text-body-md text-graphite-400">Nenhuma peça encontrada nessa categoria ainda.</p>}

        {items && items.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {items.map((item) => (
              <div key={item.id} className="aspect-square rounded-xl overflow-hidden bg-graphite-700 border border-graphite-600 relative group">
                <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                  <div className="text-body-sm font-semibold text-white truncate">{item.title}</div>
                  {item.material && <div className="text-label text-graphite-200">{item.material}</div>}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
