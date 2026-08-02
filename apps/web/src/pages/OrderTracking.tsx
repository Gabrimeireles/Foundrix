// Referência visual: design-reference/Foundrix - Mobile.dc.html -> comentário "SCREEN 5: ACOMPANHAMENTO DE PEDIDO"
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { SiteHeader } from "@/components/SiteHeader";
import { OrderTimeline } from "@/components/domain/OrderTimeline";

const STATUS_LABELS: Record<string, string> = {
  QUOTE_APPROVED: "Orçamento aprovado",
  IN_PRODUCTION: "Em produção",
  PRINTED: "Impresso",
  SHIPPED_OR_READY: "Enviado",
  DELIVERED: "Entregue"
};
const STATUS_ORDER = ["QUOTE_APPROVED", "IN_PRODUCTION", "PRINTED", "SHIPPED_OR_READY", "DELIVERED"];

type TimelineResponse = {
  orderId: string;
  currentStatus: string;
  events: { status: string; createdAt: string }[];
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });
}

export default function OrderTracking() {
  const { id } = useParams<{ id: string }>();

  const { data, isLoading } = useQuery({
    queryKey: ["order-timeline", id],
    queryFn: () => apiFetch<TimelineResponse>(`/orders/${id}/timeline`),
    enabled: !!id
  });

  const currentIndex = data ? STATUS_ORDER.indexOf(data.currentStatus) : -1;
  const eventDateByStatus = new Map((data?.events ?? []).map((e) => [e.status, e.createdAt]));

  return (
    <div className="min-h-screen bg-graphite-800">
      <SiteHeader />
      <main className="max-w-6xl mx-auto text-white px-4 lg:px-8 py-6 lg:py-14">
        <div className="grid lg:grid-cols-[1fr,1fr] gap-8 lg:gap-16 lg:items-start">
          <div>
            <h2 className="font-display text-display-md mb-1">Pedido #{id?.slice(0, 8)}</h2>
            <p className="text-body-md text-graphite-200 mb-6">
              {isLoading ? "Carregando..." : "Acompanhe cada etapa da produção da sua peça personalizada."}
            </p>

            {data && (
              <div className="bg-graphite-700 border border-graphite-600 rounded-2xl p-5 lg:p-6">
                <OrderTimeline
                  currentIndex={currentIndex}
                  steps={STATUS_ORDER.map((status) => {
                    const eventDate = eventDateByStatus.get(status);
                    return { label: STATUS_LABELS[status], date: eventDate ? formatDate(eventDate) : undefined };
                  })}
                />
              </div>
            )}
          </div>

          <div className="bg-[#2E2419] border border-[#5C4326] rounded-2xl p-4 lg:p-5 lg:mt-14">
            <div className="font-bold text-body-sm text-orange-400 mb-1">Fique de olho no seu e-mail</div>
            <div className="text-body-sm text-graphite-200">Você recebe uma notificação a cada mudança de status, até a entrega.</div>
          </div>
        </div>
      </main>
    </div>
  );
}
