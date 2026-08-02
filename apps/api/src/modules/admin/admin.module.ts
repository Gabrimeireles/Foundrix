import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { StoreModule } from "../store/store.module";
import { AnalyticsModule } from "../analytics/analytics.module";
import { QuotesModule } from "../quotes/quotes.module";
import { AdminOperationsController } from "./admin-operations.controller";
import { AdminBusinessController } from "./admin-business.controller";
import { AdminContentController } from "./admin-content.controller";
import { ProductionQueueService } from "./production-queue.service";
import { RolesGuard } from "./roles.guard";

@Module({
  imports: [AuthModule, StoreModule, AnalyticsModule, QuotesModule],
  controllers: [AdminOperationsController, AdminBusinessController, AdminContentController],
  providers: [ProductionQueueService, RolesGuard]
})
export class AdminModule {}
