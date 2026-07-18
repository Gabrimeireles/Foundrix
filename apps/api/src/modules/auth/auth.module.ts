import { Module, OnModuleInit } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { BullModule, InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { AnonymousSessionService } from "./anonymous-session.service";
import { AnonymousSessionCleanupProcessor, ANONYMOUS_SESSION_CLEANUP_QUEUE } from "./anonymous-session-cleanup.processor";
import { JwtStrategy } from "./jwt.strategy";

const CLEANUP_REPEAT_JOB_ID = "anonymous-session-cleanup-hourly";

@Module({
  imports: [
    PassportModule,
    JwtModule.register({}),
    BullModule.registerQueue({ name: ANONYMOUS_SESSION_CLEANUP_QUEUE })
  ],
  controllers: [AuthController],
  providers: [AuthService, AnonymousSessionService, AnonymousSessionCleanupProcessor, JwtStrategy],
  exports: [AuthService, AnonymousSessionService]
})
export class AuthModule implements OnModuleInit {
  constructor(@InjectQueue(ANONYMOUS_SESSION_CLEANUP_QUEUE) private readonly cleanupQueue: Queue) {}

  async onModuleInit() {
    await this.cleanupQueue.add(
      "cleanup",
      {},
      {
        jobId: CLEANUP_REPEAT_JOB_ID,
        repeat: { every: 60 * 60 * 1000 } // de hora em hora
      }
    );
  }
}
