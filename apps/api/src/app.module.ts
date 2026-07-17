import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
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

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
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
  ]
})
export class AppModule {}
