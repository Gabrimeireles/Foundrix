import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { AuthModule } from "../auth/auth.module";
import { RecallController } from "./recall.controller";
import { RecallTokenService } from "./recall-token.service";
import { RecallSchedulerService } from "./recall-scheduler.service";
import { RecallDispatchProcessor } from "./recall-dispatch.processor";
import { RECALL_DISPATCH_QUEUE } from "./recall-dispatch.constants";
import { resendClientProvider } from "../../common/resend-client.provider";

@Module({
  imports: [AuthModule, BullModule.registerQueue({ name: RECALL_DISPATCH_QUEUE })],
  controllers: [RecallController],
  providers: [RecallTokenService, RecallSchedulerService, RecallDispatchProcessor, resendClientProvider],
  exports: [RecallSchedulerService]
})
export class RecallModule {}
