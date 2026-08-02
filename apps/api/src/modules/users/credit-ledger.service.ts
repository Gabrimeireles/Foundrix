import { ForbiddenException, Injectable } from "@nestjs/common";
import { CreditTransactionReason, GenerationStage, Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { Actor } from "../../common/actor.type";

const FREE_COLUMN_BY_STAGE: Record<"CARTOON" | "PREVIEW_3D", "freeCartoonRemaining" | "freePreview3dRemaining"> = {
  CARTOON: "freeCartoonRemaining",
  PREVIEW_3D: "freePreview3dRemaining"
};

/**
 * [LEDGER DE CRÉDITO ATÔMICO] — FR-002/FR-007/FR-019.
 *
 * Cada conta/sessão tem direito a exatamente 1 geração de cartoon e 1
 * preview 3D grátis, nunca mais — não existe compra de crédito avulso na
 * plataforma (correção de escopo confirmada pelo usuário). Depois de
 * esgotadas, qualquer nova geração é bloqueada definitivamente.
 */
@Injectable()
export class CreditLedgerService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Garante que existe um ledger para o actor (cria com a concessão
   * inicial na primeira vez que aparece) e retorna se ele ainda tem a
   * geração gratuita da etapa pedida. Não debita nada — é uma checagem
   * de leitura, usada para rejeitar cedo (antes de chamar o provider
   * externo) quando o crédito já acabou.
   */
  async hasFreeGeneration(actor: Actor, stage: "CARTOON" | "PREVIEW_3D"): Promise<boolean> {
    const ledger = await this.getOrCreateLedger(actor);
    const column = FREE_COLUMN_BY_STAGE[stage];
    return ledger[column] > 0;
  }

  /**
   * Debita atomicamente a geração gratuita da etapa, na MESMA transação
   * que grava o resultado da geração (chamado de dentro de
   * `prisma.$transaction` pelo GenerationService — FR-007). Lança
   * ForbiddenException se o crédito já tiver sido consumido — inclusive
   * sob concorrência (dois requests quase simultâneos disputando o
   * mesmo crédito): o `updateMany` com WHERE no valor atual só deixa
   * um dos dois vencer a corrida.
   */
  async debitFreeGeneration(tx: Prisma.TransactionClient, actor: Actor, stage: "CARTOON" | "PREVIEW_3D", generationAttemptId: string): Promise<void> {
    const ledger = await this.getOrCreateLedger(actor, tx);
    const column = FREE_COLUMN_BY_STAGE[stage];

    const result = await tx.creditLedger.updateMany({
      where: { id: ledger.id, [column]: 1 },
      data: { [column]: 0 }
    });
    if (result.count === 0) {
      throw new ForbiddenException("Geração gratuita já utilizada — sem crédito disponível para esta ação.");
    }

    await tx.creditTransaction.create({
      data: {
        userId: actor.userId,
        sessionKey: actor.sessionKey,
        stage: stage as GenerationStage,
        reason: CreditTransactionReason.GENERATION_DEBIT,
        generationAttemptId
      }
    });
  }

  private async getOrCreateLedger(actor: Actor, tx?: Prisma.TransactionClient) {
    const db = tx ?? this.prisma;
    const where = actor.userId ? { userId: actor.userId } : { sessionKey: actor.sessionKey };

    const existing = await db.creditLedger.findUnique({ where });
    if (existing) return existing;

    try {
      const created = await db.creditLedger.create({
        data: { userId: actor.userId, sessionKey: actor.sessionKey }
      });
      // Duas concessões distintas — cartoon e preview 3D são gratuitos
      // independentemente um do outro, não um crédito fungível único.
      await db.creditTransaction.createMany({
        data: [
          { userId: actor.userId, sessionKey: actor.sessionKey, stage: GenerationStage.CARTOON, reason: CreditTransactionReason.FREE_GRANT },
          { userId: actor.userId, sessionKey: actor.sessionKey, stage: GenerationStage.PREVIEW_3D, reason: CreditTransactionReason.FREE_GRANT }
        ]
      });
      return created;
    } catch (error) {
      // Corrida entre duas requests criando o ledger da mesma conta/sessão
      // pela primeira vez ao mesmo tempo — a outra já venceu, reaproveita.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const winner = await db.creditLedger.findUnique({ where });
        if (winner) return winner;
      }
      throw error;
    }
  }
}
