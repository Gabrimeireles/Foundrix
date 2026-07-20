import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";
import { OrderTimelineService } from "./order-timeline.service";
import { OrderNotificationProcessor, ORDER_NOTIFICATION_QUEUE } from "./order-notification.processor";
import { resendClientProvider } from "../../common/resend-client.provider";
import { GenerationModule } from "../generation/generation.module";

@Module({
  imports: [BullModule.registerQueue({ name: ORDER_NOTIFICATION_QUEUE }), GenerationModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrderTimelineService, OrderNotificationProcessor, resendClientProvider],
  exports: [OrdersService, OrderTimelineService]
})
export class OrdersModule {}
