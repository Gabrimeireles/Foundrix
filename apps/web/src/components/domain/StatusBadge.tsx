import { Badge } from "@/components/ui/badge";

const STATUS_LABELS: Record<string, string> = {
  QUOTE_APPROVED: "Orçamento aprovado",
  IN_PRODUCTION: "Em produção",
  PRINTED: "Impresso",
  SHIPPED_OR_READY: "Enviado",
  DELIVERED: "Entregue"
};

const STATUS_TONES: Record<string, "neutral" | "action" | "success"> = {
  QUOTE_APPROVED: "neutral",
  IN_PRODUCTION: "action",
  PRINTED: "action",
  SHIPPED_OR_READY: "success",
  DELIVERED: "success"
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONES[status] ?? "neutral"}>{STATUS_LABELS[status] ?? status}</Badge>;
}
