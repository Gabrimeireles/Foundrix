import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { GenerationStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { StorageService } from "./storage.service";
import { MeshProcessingService } from "./mesh-processing.service";

export const PREVIEW_3D_QUEUE = "preview-3d-processing";

export type Preview3dJobData = { attemptId: string; rawMeshKey: string };

/**
 * [PROTEÇÃO DO MODELO 3D — decimação/marca d'água] Roda em background
 * depois que a malha em qualidade final volta do provider (Meshy): decima
 * e aplica marca d'água (MeshProcessingService), sobe o resultado como
 * `outputUrl` do GenerationAttempt — o único asset que o cliente chega a
 * ver nesta etapa.
 */
@Processor(PREVIEW_3D_QUEUE)
export class Preview3dProcessor extends WorkerHost {
  private readonly logger = new Logger(Preview3dProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly meshProcessing: MeshProcessingService
  ) {
    super();
  }

  async process(job: Job<Preview3dJobData>): Promise<void> {
    const { attemptId, rawMeshKey } = job.data;
    try {
      const rawGlb = await this.storage.download(rawMeshKey);
      const previewGlb = await this.meshProcessing.decimateAndWatermark(rawGlb);

      const outputKey = rawMeshKey.replace("raw-mesh.glb", "preview.glb");
      await this.storage.upload(outputKey, previewGlb, "model/gltf-binary");

      await this.prisma.generationAttempt.update({
        where: { id: attemptId },
        data: { status: GenerationStatus.DONE, outputUrl: outputKey }
      });
    } catch (error) {
      this.logger.error(`Falha ao processar preview 3D do attempt ${attemptId}`, error instanceof Error ? error.stack : undefined);
      await this.prisma.generationAttempt.update({
        where: { id: attemptId },
        data: { status: GenerationStatus.FAILED }
      });
    }
  }
}
