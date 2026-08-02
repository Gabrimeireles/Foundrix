import { Module, OnModuleInit } from "@nestjs/common";
import { BullModule, InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { AuthModule } from "../auth/auth.module";
import { UsersModule } from "../users/users.module";
import { GenerationController } from "./generation.controller";
import { GenerationService } from "./generation.service";
import { StorageService } from "./storage.service";
import { MeshProcessingService } from "./mesh-processing.service";
import { MeshValidationService } from "./mesh-validation.service";
import { SignedAssetUrlService } from "./signed-asset-url.service";
import { Preview3dProcessor, PREVIEW_3D_QUEUE } from "./preview-3d.processor";
import { PhotoRetentionProcessor, PHOTO_RETENTION_QUEUE, PHOTO_RETENTION_REPEAT_JOB_ID } from "./photo-retention.processor";
import { CartoonOpenAiProvider } from "./providers/cartoon-openai.provider";
import { Meshy3dProvider } from "./providers/meshy-3d.provider";
import { CARTOON_GENERATION_PROVIDER, MESH_3D_GENERATION_PROVIDER } from "./providers/generation-provider.interface";

@Module({
  imports: [
    AuthModule,
    UsersModule,
    BullModule.registerQueue({ name: PREVIEW_3D_QUEUE }),
    BullModule.registerQueue({ name: PHOTO_RETENTION_QUEUE })
  ],
  controllers: [GenerationController],
  providers: [
    GenerationService,
    StorageService,
    MeshProcessingService,
    MeshValidationService,
    SignedAssetUrlService,
    Preview3dProcessor,
    PhotoRetentionProcessor,
    { provide: CARTOON_GENERATION_PROVIDER, useClass: CartoonOpenAiProvider },
    { provide: MESH_3D_GENERATION_PROVIDER, useClass: Meshy3dProvider }
  ],
  exports: [StorageService, SignedAssetUrlService]
})
export class GenerationModule implements OnModuleInit {
  constructor(@InjectQueue(PHOTO_RETENTION_QUEUE) private readonly retentionQueue: Queue) {}

  async onModuleInit() {
    // FR-022 — checagem diária às 04:00 (janela de baixo tráfego).
    await this.retentionQueue.add(
      "cleanup",
      {},
      { jobId: PHOTO_RETENTION_REPEAT_JOB_ID, repeat: { pattern: "0 4 * * *" } }
    );
  }
}
