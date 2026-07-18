import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Order, QuoteStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Cria o Order a partir de um Quote válido — ainda sem pagamento (FR-008/FR-009). */
  async createFromQuote(userId: string, quoteId: string): Promise<Order> {
    const quote = await this.prisma.quote.findUnique({ where: { id: quoteId }, include: { order: true } });
    if (!quote || quote.userId !== userId) {
      throw new NotFoundException("Orçamento não encontrado");
    }
    if (quote.order) {
      throw new BadRequestException("Este orçamento já tem um pedido associado");
    }
    if (quote.status !== QuoteStatus.PENDING || quote.expiresAt < new Date()) {
      throw new BadRequestException("Orçamento expirado — reabra via link de recall");
    }

    return this.prisma.order.create({
      data: { userId, quoteId: quote.id }
    });
  }

  async findById(id: string, userId: string): Promise<Order> {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order || order.userId !== userId) throw new NotFoundException();
    return order;
  }
}
