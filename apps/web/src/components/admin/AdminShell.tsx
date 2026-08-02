// Referência visual: design-reference/Foundrix - Admin Desktop.dc.html -> sidebar (SIDEBAR/MAIN)
import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/BrandMark";

export function AdminShell({ mode, title, children }: { mode: "operacao" | "negocio" | "conteudo"; title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-graphite-900 text-white flex flex-col lg:flex-row">
      <aside className="lg:w-[220px] flex-none bg-graphite-800 border-b lg:border-b-0 lg:border-r border-graphite-600 p-3.5 flex lg:flex-col gap-1">
        <div className="flex items-center gap-2 px-2 py-1.5 lg:pb-5 mr-4 lg:mr-0">
          <BrandMark />
        </div>
        <div className="hidden lg:block text-label uppercase text-graphite-400 px-2.5 pt-2 pb-1">Modo</div>
        <nav className="flex lg:flex-col gap-1">
          <Link
            to="/admin/operacao"
            className={`flex items-center gap-2 px-2.5 py-2 rounded-md text-body-sm font-semibold ${
              mode === "operacao" ? "bg-graphite-600 text-white" : "text-graphite-300 hover:text-white"
            }`}
          >
            <span className="w-1.5 h-1.5 bg-orange-500 rotate-45" />
            Operação
          </Link>
          <Link
            to="/admin/negocio"
            className={`flex items-center gap-2 px-2.5 py-2 rounded-md text-body-sm font-semibold ${
              mode === "negocio" ? "bg-graphite-600 text-white" : "text-graphite-300 hover:text-white"
            }`}
          >
            <span className="w-1.5 h-1.5 bg-orange-500 rotate-45" />
            Negócio
          </Link>
          <Link
            to="/admin/conteudo"
            className={`flex items-center gap-2 px-2.5 py-2 rounded-md text-body-sm font-semibold ${
              mode === "conteudo" ? "bg-graphite-600 text-white" : "text-graphite-300 hover:text-white"
            }`}
          >
            <span className="w-1.5 h-1.5 bg-orange-500 rotate-45" />
            Conteúdo
          </Link>
        </nav>
      </aside>

      <main className="flex-1 p-5 lg:p-8 overflow-x-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-display text-display-md">{title}</h1>
        </div>
        {children}
      </main>
    </div>
  );
}
