import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

type RawRow = { month: string; stage: string; reason: string; count: bigint };
export type CreditUsageRow = { month: string; stage: string; reason: string; count: number };

/** FR-017 — consumo de créditos por período (agregado por etapa/motivo), a partir de CreditTransaction. */
@Injectable()
export class CreditUsageService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<CreditUsageRow[]> {
    const rows = await this.prisma.$queryRaw<RawRow[]>`
      SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') as month, stage, reason, count(*) as count
      FROM "CreditTransaction"
      GROUP BY 1, 2, 3
      ORDER BY 1`;

    return rows.map((r) => ({ month: r.month, stage: r.stage, reason: r.reason, count: Number(r.count) }));
  }
}
