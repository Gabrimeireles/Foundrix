import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

type MonthCount = { month: string; count: bigint };
export type FunnelMonth = { month: string; cartoon: number; preview3d: number; quote: number; order: number; payment: number };

/** FR-017/FR-021 — conversão do funil do Studio por etapa, mês a mês. */
@Injectable()
export class FunnelMetricsService {
  constructor(private readonly prisma: PrismaService) {}

  async getFunnel(): Promise<FunnelMonth[]> {
    const [cartoon, preview3d, quote, order, payment] = await Promise.all([
      this.prisma.$queryRaw<MonthCount[]>`
        SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') as month, count(*) as count
        FROM "GenerationAttempt" WHERE stage = 'CARTOON' AND status = 'DONE' GROUP BY 1`,
      this.prisma.$queryRaw<MonthCount[]>`
        SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') as month, count(*) as count
        FROM "GenerationAttempt" WHERE stage = 'PREVIEW_3D' AND status = 'DONE' GROUP BY 1`,
      this.prisma.$queryRaw<MonthCount[]>`
        SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') as month, count(*) as count
        FROM "Quote" GROUP BY 1`,
      this.prisma.$queryRaw<MonthCount[]>`
        SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') as month, count(*) as count
        FROM "Order" GROUP BY 1`,
      this.prisma.$queryRaw<MonthCount[]>`
        SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') as month, count(*) as count
        FROM "Payment" WHERE status = 'succeeded' GROUP BY 1`
    ]);

    const months = new Set([...cartoon, ...preview3d, ...quote, ...order, ...payment].map((r) => r.month));
    const asMap = (rows: MonthCount[]) => new Map(rows.map((r) => [r.month, Number(r.count)]));
    const cartoonMap = asMap(cartoon);
    const preview3dMap = asMap(preview3d);
    const quoteMap = asMap(quote);
    const orderMap = asMap(order);
    const paymentMap = asMap(payment);

    return Array.from(months)
      .sort()
      .map((month) => ({
        month,
        cartoon: cartoonMap.get(month) ?? 0,
        preview3d: preview3dMap.get(month) ?? 0,
        quote: quoteMap.get(month) ?? 0,
        order: orderMap.get(month) ?? 0,
        payment: paymentMap.get(month) ?? 0
      }));
  }
}
