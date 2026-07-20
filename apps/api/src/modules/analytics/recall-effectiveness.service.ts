import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

export type RecallEffectivenessRow = { label: string; sent: number; opened: number; recovered: number; revenueBrl: number };

/** User Story 6 — efetividade de recall por etapa/janela de abandono (1h/24h/72h/7d). */
@Injectable()
export class RecallEffectivenessService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<RecallEffectivenessRow[]> {
    const events = await this.prisma.recallEvent.findMany({
      include: { quote: { include: { order: { include: { payment: true } } } } }
    });

    const byLabel = new Map<string, RecallEffectivenessRow>();
    for (const event of events) {
      const bucket = byLabel.get(event.label) ?? { label: event.label, sent: 0, opened: 0, recovered: 0, revenueBrl: 0 };
      bucket.sent += 1;
      if (event.openedAt) bucket.opened += 1;
      if (event.convertedAt) {
        bucket.recovered += 1;
        if (event.quote.order?.payment?.status === "succeeded") {
          bucket.revenueBrl += Number(event.quote.order.payment.amountBrl);
        }
      }
      byLabel.set(event.label, bucket);
    }

    return Array.from(byLabel.values()).sort((a, b) => a.label.localeCompare(b.label));
  }
}
