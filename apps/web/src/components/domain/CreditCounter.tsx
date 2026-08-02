import { Badge } from "@/components/ui/badge";

export function CreditCounter({ label, empty = false, className }: { label: string; empty?: boolean; className?: string }) {
  return (
    <Badge tone={empty ? "danger" : "action"} className={className}>
      {label}
    </Badge>
  );
}
