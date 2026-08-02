import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { BullModule } from "@nestjs/bullmq";
import { HealthController } from "./health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./modules/auth/auth.module";
import { UsersModule } from "./modules/users/users.module";
import { GenerationModule } from "./modules/generation/generation.module";
import { QuotesModule } from "./modules/quotes/quotes.module";
import { OrdersModule } from "./modules/orders/orders.module";
import { PaymentsModule } from "./modules/payments/payments.module";
import { StoreModule } from "./modules/store/store.module";
import { AdminModule } from "./modules/admin/admin.module";
import { RecallModule } from "./modules/recall/recall.module";
import { AnalyticsModule } from "./modules/analytics/analytics.module";

function parseRedisConnection(redisUrl: string | undefined) {
  const url = new URL(redisUrl ?? "redis://localhost:6379");
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    password: url.password || undefined
  };
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: parseRedisConnection(config.get<string>("REDIS_URL"))
      })
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    GenerationModule,
    QuotesModule,
    OrdersModule,
    PaymentsModule,
    StoreModule,
    AdminModule,
    RecallModule,
    AnalyticsModule
  ],
  controllers: [HealthController]
})
export class AppModule {}
