// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 0: UPLOAD / LANDING"
// Recriar fielmente ao mockup usando os componentes shadcn/ui + tokens de packages/design-tokens.
import { BrandMark } from "@/components/BrandMark";

export default function Upload() {
  return (
    <main className="min-h-screen bg-graphite-800 text-white p-4">
      <BrandMark withTagline />
      <p className="text-body-md text-graphite-200 mt-6">
        TODO: recriar esta tela a partir da referência (SCREEN 0: UPLOAD / LANDING).
      </p>
    </main>
  );
}
