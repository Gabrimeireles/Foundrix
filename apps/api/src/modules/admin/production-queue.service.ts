import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { GenerationAttempt, GenerationStage, OrderStatus, Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

const PAGE_SIZE = 20;

@Injectable()
export class ProductionQueueService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * User Story 5 — sem model dedicado (ver contracts/admin.md): consulta
   * direta sobre Order (por status) e GenerationAttempt (FINAL_3D
   * flagged, ainda sem decisão). Paginado (20/página) e filtrável por
   * status — sem isso a fila cresce sem limite (uma linha por Order não
   * entregue) e quebra a tela em qualquer loja com volume real.
   */
  async getQueue(status?: OrderStatus, page = 1) {
    const where: Prisma.OrderWhereInput = status ? { status } : { status: { not: OrderStatus.DELIVERED } };
    const skip = (Math.max(1, page) - 1) * PAGE_SIZE;

    const [orders, total, countsByStatusRaw, flaggedGenerationAttempts] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: { quote: { select: { size: true, material: true, complexity: true } }, user: { select: { email: true } } },
        orderBy: { createdAt: "asc" },
        skip,
        take: PAGE_SIZE
      }),
      this.prisma.order.count({ where }),
      this.prisma.order.groupBy({ by: ["status"], where: { status: { not: OrderStatus.DELIVERED } }, _count: true }),
      this.prisma.generationAttempt.findMany({
        where: { stage: GenerationStage.FINAL_3D, flaggedProblematic: true, approvedAt: null, rejectedAt: null },
        orderBy: { createdAt: "asc" }
      })
    ]);

    const countsByStatus = Object.fromEntries(countsByStatusRaw.map((c) => [c.status, c._count]));

    return { orders, total, page, pageSize: PAGE_SIZE, countsByStatus, flaggedGenerationAttempts };
  }

  /** FR-016 — aprova manualmente; libera Order.finalModelUrl (bloqueado desde a geração por estar flagged). */
  async approve(attemptId: string, operatorId: string): Promise<void> {
    const attempt = await this.loadPendingReview(attemptId);
    const order = await this.findOrderForFinalAttempt(attempt);

    await this.prisma.$transaction(async (tx) => {
      await tx.generationAttempt.update({ where: { id: attemptId }, data: { approvedById: operatorId, approvedAt: new Date() } });
      if (order) {
        await tx.order.update({ where: { id: order.id }, data: { finalModelUrl: attempt.outputUrl } });
      }
    });
  }

  /** Rejeita — o pedido correspondente segue bloqueado até uma nova geração ou nova decisão manual. */
  async reject(attemptId: string, operatorId: string): Promise<void> {
    await this.loadPendingReview(attemptId);
    await this.prisma.generationAttempt.update({ where: { id: attemptId }, data: { approvedById: operatorId, rejectedAt: new Date() } });
  }

  private async loadPendingReview(attemptId: string): Promise<GenerationAttempt> {
    const attempt = await this.prisma.generationAttempt.findUnique({ where: { id: attemptId } });
    if (!attempt) throw new NotFoundException("Tentativa de geração não encontrada");
    if (!attempt.flaggedProblematic || attempt.approvedAt || attempt.rejectedAt) {
      throw new ConflictException("Esta tentativa não está pendente de revisão — nada a decidir");
    }
    return attempt;
  }

  private findOrderForFinalAttempt(attempt: GenerationAttempt) {
    return this.prisma.order.findFirst({
      where: { quote: { generationAttempt: { sourceGenerationAttemptId: attempt.sourceGenerationAttemptId } } }
    });
  }
}
