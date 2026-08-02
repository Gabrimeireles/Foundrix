import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Actor } from "../../common/actor.type";

@Injectable()
export class ProductClickService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * FR-013 — registra interesse (clique), nunca uma venda confirmada.
   * Aceita clique totalmente anônimo (`actor` pode ser `undefined`).
   */
  async recordClick(storeProductId: string, actor: Actor | undefined): Promise<void> {
    const product = await this.prisma.storeProduct.findUnique({ where: { id: storeProductId } });
    if (!product) throw new NotFoundException("Produto não encontrado");

    await this.prisma.productClickEvent.create({
      data: {
        storeProductId,
        userId: actor && "userId" in actor ? actor.userId : undefined,
        sessionKey: actor && "sessionKey" in actor ? actor.sessionKey : undefined
      }
    });
  }
}
