import { ConflictException, GoneException, Injectable, NotFoundException } from "@nestjs/common";
import { Order, OrderStatus, QuoteStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { OrderTimelineService } from "./order-timeline.service";

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly timeline: OrderTimelineService
  ) {}

  /** Cria o Order a partir de um Quote válido — ainda sem pagamento (FR-008/FR-009). */
  async createFromQuote(userId: string, quoteId: string): Promise<Order> {
    const quote = await this.prisma.quote.findUnique({ where: { id: quoteId }, include: { order: true } });
    if (!quote || quote.userId !== userId) {
      throw new NotFoundException("Orçamento não encontrado");
    }
    if (quote.order) {
      throw new ConflictException("Este orçamento já tem um pedido associado");
    }
    if (quote.status === QuoteStatus.EXPIRED || quote.expiresAt < new Date()) {
      throw new GoneException("Orçamento expirado — reabra via link de recall (FR-006)");
    }

    const order = await this.prisma.$transaction(async (tx) => {
      const created = await tx.order.create({ data: { userId, quoteId: quote.id } });
      await tx.orderStatusEvent.create({ data: { orderId: created.id, status: OrderStatus.QUOTE_APPROVED } });
      return created;
    });
    await this.timeline.notifyStatusChange(order.id, OrderStatus.QUOTE_APPROVED);

    return order;
  }

  async findById(id: string, userId: string): Promise<Order> {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order || order.userId !== userId) throw new NotFoundException();
    return order;
  }
}
