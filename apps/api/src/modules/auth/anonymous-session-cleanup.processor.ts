import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { PrismaService } from "../../prisma/prisma.service";

export const ANONYMOUS_SESSION_CLEANUP_QUEUE = "anonymous-session-cleanup";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Roda periodicamente (agendado via BullMQ repeatable job em
 * AuthModule.onModuleInit) e apaga a foto original (inputUrl) de
 * tentativas de geração de sessões anônimas com mais de 24h — FR-018.
 * O registro em si (GenerationAttempt) permanece para auditoria de
 * funil (FR-021); só o dado sensível (a imagem) é removido.
 */
@Processor(ANONYMOUS_SESSION_CLEANUP_QUEUE)
export class AnonymousSessionCleanupProcessor extends WorkerHost {
  private readonly logger = new Logger(AnonymousSessionCleanupProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(_job: Job): Promise<void> {
    const cutoff = new Date(Date.now() - SESSION_TTL_MS);
    const result = await this.prisma.generationAttempt.updateMany({
      where: {
        userId: null,
        sessionKey: { not: null },
        createdAt: { lt: cutoff },
        inputUrl: { not: null }
      },
      data: { inputUrl: null }
    });
    if (result.count > 0) {
      this.logger.log(`Limpou a foto original de ${result.count} tentativa(s) de sessão anônima expirada(s).`);
    }
  }
}
