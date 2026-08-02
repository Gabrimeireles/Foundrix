import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Actor } from "../../common/actor.type";
import { StorageService } from "./storage.service";

/**
 * [PROTEÇÃO DO MODELO 3D — URL assinada] Toda entrega de asset 3D passa
 * por aqui — nunca uma URL pública/estática (Princípio III). Para o
 * modelo final em qualidade de impressão, o pagamento é revalidado a
 * cada emissão, não só no momento em que o arquivo foi gerado.
 */
@Injectable()
export class SignedAssetUrlService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService
  ) {}

  /** Preview 3D / cartoon — apenas confirma posse do GenerationAttempt. */
  async getGenerationOutputUrl(attemptId: string, actor: Actor): Promise<string> {
    const attempt = await this.prisma.generationAttempt.findUnique({ where: { id: attemptId } });
    const owns = !!attempt && ((actor.userId && attempt.userId === actor.userId) || (actor.sessionKey && attempt.sessionKey === actor.sessionKey));
    if (!owns || !attempt!.outputUrl) {
      throw new NotFoundException();
    }
    return this.storage.getSignedDownloadUrl(attempt!.outputUrl);
  }

  /**
   * Modelo 3D final em qualidade de impressão — FR-008/SC-003: nunca
   * liberado sem pagamento confirmado, revalidado neste exato momento
   * (não confia apenas no fato de `finalModelUrl` estar preenchido).
   */
  async getFinalModelUrl(orderId: string, actor: Actor): Promise<string> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { payment: true } });
    if (!order) throw new NotFoundException();

    const owns = (actor.userId && order.userId === actor.userId) ?? false;
    if (!owns) throw new NotFoundException();

    if (!order.payment || order.payment.status !== "succeeded" || !order.finalModelUrl) {
      throw new ForbiddenException("Modelo final ainda não liberado — pagamento não confirmado.");
    }

    return this.storage.getSignedDownloadUrl(order.finalModelUrl);
  }
}
