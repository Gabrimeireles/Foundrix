import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

export type RevenueByChannel = {
  studio: { revenueBrl: number };
  catalog: { clicks: number; revenueBrl: null };
};

/**
 * FR-017 — receita confirmada do Studio (Stripe) SEMPRE segregada dos
 * cliques de interesse do catálogo. `catalog.revenueBrl` é sempre `null`
 * (nunca um número inferido) porque a venda acontece no marketplace
 * externo — não temos como confirmar receita real a partir de um clique.
 */
@Injectable()
export class RevenueByChannelService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<RevenueByChannel> {
    const [studioRevenue, catalogClicks] = await Promise.all([
      this.prisma.payment.aggregate({ _sum: { amountBrl: true }, where: { status: "succeeded" } }),
      this.prisma.productClickEvent.count()
    ]);

    return {
      studio: { revenueBrl: Number(studioRevenue._sum.amountBrl ?? 0) },
      catalog: { clicks: catalogClicks, revenueBrl: null }
    };
  }
}
