import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { OrderStatus, Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { ORDER_NOTIFICATION_QUEUE } from "./order-notification.processor";

@Injectable()
export class OrderTimelineService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(ORDER_NOTIFICATION_QUEUE) private readonly notificationQueue: Queue
  ) {}

  /**
   * Retorna a operação Prisma pra criar o evento de status — pensada pra
   * entrar no MESMO array de `$transaction` que já muda `Order.status`
   * (mesmo padrão do ledger de crédito: nunca gravar o histórico depois,
   * fora da transação que efetivou a mudança).
   */
  statusEventCreateOp(orderId: string, status: OrderStatus): Prisma.PrismaPromise<unknown> {
    return this.prisma.orderStatusEvent.create({ data: { orderId, status } });
  }

  /** Best-effort — chamada depois que a transação acima já commitou. */
  async notifyStatusChange(orderId: string, status: OrderStatus): Promise<void> {
    await this.notificationQueue.add("status-changed", { orderId, status });
  }

  async getTimeline(orderId: string, userId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.userId !== userId) throw new NotFoundException("Pedido não encontrado");

    const events = await this.prisma.orderStatusEvent.findMany({
      where: { orderId },
      orderBy: { createdAt: "asc" }
    });

    return { orderId, currentStatus: order.status, events };
  }
}
