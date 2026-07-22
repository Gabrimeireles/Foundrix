// Menu superior fixo (sticky), compartilhado por toda a Home e o fluxo do
// Studio/site — antes só a Home tinha header, o resto das telas navegava
// "solto" sem menu nenhum. Sempre no tema escuro (graphite), mesmo sobre
// páginas de fundo claro (Loja/Orçamento/Checkout), pra manter a marca
// consistente em vez de recalcular contraste por página.
import { Link, useLocation } from "react-router-dom";
import { BrandMark } from "@/components/BrandMark";
import { useAuth } from "@/lib/auth-context";

// Nav simplificada pra bater com o novo design (ui_kits/website/index.html):
// o CTA "Ir para o Studio" já cobre a ação de ir pro Studio, então o link de
// texto "Studio" saiu (era redundante com o botão). "Painel" continua condicional
// pra operador/admin — o kit não modela essa navegação autenticada porque é um
// kit de cliente, mas a função é real neste app e não pode sumir da nav.
const NAV_LINKS = [
  { to: "/biblioteca", label: "Biblioteca" },
  { to: "/loja", label: "Loja" }
];

export function SiteHeader() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const isAdmin = user?.role === "OPERATOR" || user?.role === "ADMIN";

  return (
    <header className="fx-hex sticky top-0 z-40 bg-graphite-800/95 backdrop-blur border-b border-graphite-600">
      <nav className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-4 lg:px-8 py-1.5">
        <Link to="/" className="shrink-0">
          <BrandMark size="xl" />
        </Link>
        <div className="hidden md:flex items-center gap-7 text-body-md font-semibold text-graphite-200">
          {NAV_LINKS.map((l) => (
            <Link key={l.to} to={l.to} className={`hover:text-white transition-colors ${pathname.startsWith(l.to) ? "text-white" : ""}`}>
              {l.label}
            </Link>
          ))}
          {isAdmin && (
            <Link to="/admin/operacao" className={`hover:text-white transition-colors ${pathname.startsWith("/admin") ? "text-white" : ""}`}>
              Painel
            </Link>
          )}
        </div>
        <Link
          to="/studio"
          className="shrink-0 bg-orange-500 hover:bg-orange-600 text-white font-bold text-body-sm md:text-body-md px-4 py-2.5 rounded-md shadow-cta transition-colors whitespace-nowrap"
        >
          Ir para o Studio
        </Link>
      </nav>
    </header>
  );
}
