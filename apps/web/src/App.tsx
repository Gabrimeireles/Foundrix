import { BrowserRouter, Routes, Route } from "react-router-dom";
import Upload from "./pages/Upload";
import CartoonResult from "./pages/CartoonResult";
import Preview3D from "./pages/Preview3D";
import Quote from "./pages/Quote";
import Checkout from "./pages/Checkout";
import OrderTracking from "./pages/OrderTracking";
import Catalog from "./pages/Catalog";
import Library from "./pages/Library";
import SystemStates from "./pages/SystemStates";
import AdminOperations from "./pages/admin/Operations";
import AdminBusiness from "./pages/admin/Business";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Upload />} />
        <Route path="/studio/cartoon" element={<CartoonResult />} />
        <Route path="/studio/preview-3d" element={<Preview3D />} />
        <Route path="/studio/orcamento" element={<Quote />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/pedidos/:id" element={<OrderTracking />} />
        <Route path="/loja" element={<Catalog />} />
        <Route path="/biblioteca" element={<Library />} />
        <Route path="/_states" element={<SystemStates />} />
        <Route path="/admin/operacao" element={<AdminOperations />} />
        <Route path="/admin/negocio" element={<AdminBusiness />} />
      </Routes>
    </BrowserRouter>
  );
}
