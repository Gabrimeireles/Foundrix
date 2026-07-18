import { BadGatewayException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { GenerationAttempt, GenerationStage, GenerationStatus, Order } from "@prisma/client";
import * as crypto from "crypto";
import { PrismaService } from "../../prisma/prisma.service";
import { Actor } from "../../common/actor.type";
import { CreditLedgerService } from "../users/credit-ledger.service";
import { StorageService } from "./storage.service";
import { MeshValidationService } from "./mesh-validation.service";
import { QuoteMaterial } from "../quotes/quote-pricing";
import {
  CARTOON_GENERATION_PROVIDER,
  CartoonGenerationProvider,
  MESH_3D_GENERATION_PROVIDER,
  Mesh3dGenerationProvider
} from "./providers/generation-provider.interface";
import { CartoonStyleKey } from "./cartoon-styles";
import { PREVIEW_3D_QUEUE, Preview3dJobData } from "./preview-3d.processor";

@Injectable()
export class GenerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly creditLedger: CreditLedgerService,
    private readonly storage: StorageService,
    private readonly meshValidation: MeshValidationService,
    @Inject(CARTOON_GENERATION_PROVIDER) private readonly cartoonProvider: CartoonGenerationProvider,
    @Inject(MESH_3D_GENERATION_PROVIDER) private readonly mesh3dProvider: Mesh3dGenerationProvider,
    @InjectQueue(PREVIEW_3D_QUEUE) private readonly preview3dQueue: Queue<Preview3dJobData>
  ) {}

  async generateCartoon(actor: Actor, style: CartoonStyleKey, photoBuffer: Buffer): Promise<GenerationAttempt> {
    const hasFree = await this.creditLedger.hasFreeGeneration(actor, "CARTOON");
    if (!hasFree) {
      throw new ForbiddenException("Geração de cartoon gratuita já utilizada — sem crédito disponível.");
    }

    const folder = crypto.randomUUID();
    const inputKey = `generations/${folder}/input.png`;
    await this.storage.upload(inputKey, photoBuffer, "image/png");

    try {
      const result = await this.cartoonProvider.generateCartoon({ photoBuffer, style });
      const outputKey = `generations/${folder}/cartoon.${extensionFor(result.outputMimeType)}`;
      await this.storage.upload(outputKey, result.outputBuffer, result.outputMimeType);

      return await this.prisma.$transaction(async (tx) => {
        const attempt = await tx.generationAttempt.create({
          data: {
            userId: actor.userId,
            sessionKey: actor.sessionKey,
            stage: GenerationStage.CARTOON,
            status: GenerationStatus.DONE,
            provider: result.providerName,
            creditsUsed: 1,
            costUsd: result.costUsd,
            inputUrl: inputKey,
            outputUrl: outputKey
          }
        });
        await this.creditLedger.debitFreeGeneration(tx, actor, "CARTOON", attempt.id);
        return attempt;
      });
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      // FR-007 — mesmo em falha do provider, o resultado (falho) é
      // registrado imediatamente; a geração gratuita NÃO é debitada.
      await this.prisma.generationAttempt.create({
        data: {
          userId: actor.userId,
          sessionKey: actor.sessionKey,
          stage: GenerationStage.CARTOON,
          status: GenerationStatus.FAILED,
          provider: "openai",
          creditsUsed: 0,
          costUsd: 0,
          inputUrl: inputKey
        }
      });
      throw new BadGatewayException("Falha ao gerar a versão cartoon. Sua tentativa não foi descontada. Tente outra foto.");
    }
  }

  async generatePreview3d(actor: Actor, cartoonAttemptId: string): Promise<GenerationAttempt> {
    const cartoonAttempt = await this.prisma.generationAttempt.findUnique({ where: { id: cartoonAttemptId } });
    const owns =
      !!cartoonAttempt &&
      cartoonAttempt.stage === GenerationStage.CARTOON &&
      cartoonAttempt.status === GenerationStatus.DONE &&
      ((actor.userId && cartoonAttempt.userId === actor.userId) || (actor.sessionKey && cartoonAttempt.sessionKey === actor.sessionKey));
    if (!owns || !cartoonAttempt!.outputUrl) {
      throw new NotFoundException("Geração de cartoon aprovada não encontrada");
    }

    const hasFree = await this.creditLedger.hasFreeGeneration(actor, "PREVIEW_3D");
    if (!hasFree) {
      throw new ForbiddenException("Preview 3D gratuito já utilizado — sem crédito disponível.");
    }

    const cartoonImageBuffer = await this.storage.download(cartoonAttempt!.outputUrl);

    try {
      const result = await this.mesh3dProvider.generateMesh({ cartoonImageBuffer });
      const folder = crypto.randomUUID();
      const rawMeshKey = `generations/${folder}/raw-mesh.glb`;
      await this.storage.upload(rawMeshKey, result.outputBuffer, result.outputMimeType);

      // O custo do provider já foi incorrido neste ponto (a chamada
      // externa terminou com sucesso) — registrar costUsd e debitar o
      // crédito aqui, mesmo que a decimação/marca d'água (etapa local,
      // determinística) ainda rode em background no processor (T024).
      return await this.prisma.$transaction(async (tx) => {
        const attempt = await tx.generationAttempt.create({
          data: {
            userId: actor.userId,
            sessionKey: actor.sessionKey,
            stage: GenerationStage.PREVIEW_3D,
            status: GenerationStatus.PENDING,
            provider: result.providerName,
            creditsUsed: 1,
            costUsd: result.costUsd,
            sourceGenerationAttemptId: cartoonAttempt!.id
          }
        });
        await this.creditLedger.debitFreeGeneration(tx, actor, "PREVIEW_3D", attempt.id);
        await this.preview3dQueue.add("process", { attemptId: attempt.id, rawMeshKey });
        return attempt;
      });
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      await this.prisma.generationAttempt.create({
        data: {
          userId: actor.userId,
          sessionKey: actor.sessionKey,
          stage: GenerationStage.PREVIEW_3D,
          status: GenerationStatus.FAILED,
          provider: "meshy",
          creditsUsed: 0,
          costUsd: 0
        }
      });
      throw new BadGatewayException("Falha ao gerar o preview 3D. Sua tentativa não foi descontada. Tente novamente.");
    }
  }

  /**
   * [PROTEÇÃO DO MODELO 3D — liberação do modelo final] FR-008: só
   * aceito com pagamento integral confirmado. Roda as checagens de
   * FR-016 (T036); se sinalizado como problemático, o arquivo é gerado
   * e registrado mas `Order.finalModelUrl` só é preenchido depois da
   * aprovação manual do operador — nunca liberado direto ao cliente.
   */
  async generateFinal3d(actor: { userId: string }, orderId: string): Promise<GenerationAttempt> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { quote: { include: { generationAttempt: true } }, payment: true }
    });
    if (!order || order.userId !== actor.userId) {
      throw new NotFoundException();
    }
    if (!order.payment || order.payment.status !== "succeeded") {
      throw new ForbiddenException("Modelo 3D final só pode ser gerado após pagamento integral confirmado.");
    }
    if (order.finalModelUrl) {
      // Já liberado — idempotente, não gera de novo nem cobra de novo.
      const existing = await this.prisma.generationAttempt.findFirst({
        where: { stage: GenerationStage.FINAL_3D, outputUrl: order.finalModelUrl }
      });
      if (existing) return existing;
    }

    const cartoonAttemptId = order.quote.generationAttempt?.sourceGenerationAttemptId;
    const cartoonAttempt = cartoonAttemptId ? await this.prisma.generationAttempt.findUnique({ where: { id: cartoonAttemptId } }) : null;
    if (!cartoonAttempt?.outputUrl) {
      throw new NotFoundException("Imagem cartoon de origem não encontrada para este pedido");
    }

    const cartoonImageBuffer = await this.storage.download(cartoonAttempt.outputUrl);

    try {
      const result = await this.mesh3dProvider.generateMesh({ cartoonImageBuffer });
      const { flaggedProblematic, flagReason } = await this.meshValidation.validate(result.outputBuffer, order.quote.material as QuoteMaterial);

      const folder = crypto.randomUUID();
      const finalKey = `generations/${folder}/final.glb`;
      await this.storage.upload(finalKey, result.outputBuffer, result.outputMimeType);

      return await this.prisma.$transaction(async (tx) => {
        const attempt = await tx.generationAttempt.create({
          data: {
            userId: actor.userId,
            stage: GenerationStage.FINAL_3D,
            status: GenerationStatus.DONE,
            provider: result.providerName,
            creditsUsed: 0, // fora do sistema de crédito gratuito — é a entrega paga
            costUsd: result.costUsd,
            outputUrl: finalKey,
            sourceGenerationAttemptId: cartoonAttempt.id,
            flaggedProblematic,
            flagReason
          }
        });

        if (!flaggedProblematic) {
          await tx.order.update({ where: { id: order.id }, data: { finalModelUrl: finalKey } });
        }
        // Se flaggedProblematic, finalModelUrl fica null até um operador
        // aprovar manualmente (User Story 5, fora do escopo desta rodada).

        return attempt;
      });
    } catch (error) {
      await this.prisma.generationAttempt.create({
        data: {
          userId: actor.userId,
          stage: GenerationStage.FINAL_3D,
          status: GenerationStatus.FAILED,
          provider: "meshy",
          creditsUsed: 0,
          costUsd: 0,
          sourceGenerationAttemptId: cartoonAttempt.id
        }
      });
      throw new BadGatewayException("Falha ao gerar o modelo 3D final. Nossa equipe foi notificada.");
    }
  }
}

function extensionFor(mimeType: string): string {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/jpeg") return "jpg";
  return "bin";
}
