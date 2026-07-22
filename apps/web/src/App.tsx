import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/query-client";
import { AuthProvider, RequireAuth, RequireRole } from "./lib/auth-context";
import { StudioFlowProvider } from "./lib/studio-flow-context";
import Home from "./pages/Home";
import Upload from "./pages/Upload";
import CartoonResult from "./pages/CartoonResult";
import Preview3D from "./pages/Preview3D";
import Quote from "./pages/Quote";
import Checkout from "./pages/Checkout";
import RecallReopen from "./pages/RecallReopen";
import OrderTracking from "./pages/OrderTracking";
import Catalog from "./pages/Catalog";
import Library from "./pages/Library";
import SystemStates from "./pages/SystemStates";
import AdminOperations from "./pages/admin/Operations";
import AdminBusiness from "./pages/admin/Business";
import AdminContent from "./pages/admin/Content";
import { Toaster } from "./components/ui/sonner";

function StudioLayout() {
  return (
    <StudioFlowProvider>
      <Outlet />
    </StudioFlowProvider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Site — landing page, mostra a empresa e leva pro Studio */}
            <Route path="/" element={<Home />} />

            {/* Studio — funciona por inteiro em sessão anônima, compartilha estado do fluxo */}
            <Route element={<StudioLayout />}>
              <Route path="/studio" element={<Upload />} />
              <Route path="/studio/cartoon" element={<CartoonResult />} />
              <Route path="/studio/preview-3d" element={<Preview3D />} />
              <Route path="/studio/orcamento" element={<Quote />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/recall/:quoteId/reopen" element={<RecallReopen />} />
            </Route>

            {/* Demais rotas públicas */}
            <Route path="/loja" element={<Catalog />} />
            <Route path="/biblioteca" element={<Library />} />
            <Route path="/_states" element={<SystemStates />} />

            {/* Rotas autenticadas — exigem conta cadastrada (não basta sessão anônima) */}
            <Route
              path="/pedidos/:id"
              element={
                <RequireAuth>
                  <OrderTracking />
                </RequireAuth>
              }
            />

            {/* Rotas do painel admin — exigem papel de operador ou administrador */}
            <Route
              path="/admin/operacao"
              element={
                <RequireRole roles={["OPERATOR", "ADMIN"]}>
                  <AdminOperations />
                </RequireRole>
              }
            />
            <Route
              path="/admin/negocio"
              element={
                <RequireRole roles={["ADMIN"]}>
                  <AdminBusiness />
                </RequireRole>
              }
            />
            <Route
              path="/admin/conteudo"
              element={
                <RequireRole roles={["OPERATOR", "ADMIN"]}>
                  <AdminContent />
                </RequireRole>
              }
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      <Toaster />
    </QueryClientProvider>
  );
}
