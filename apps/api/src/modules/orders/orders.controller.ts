import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { OrdersService } from "./orders.service";
import { OrderTimelineService } from "./order-timeline.service";
import { CreateOrderDto } from "./dto/create-order.dto";
import { SignedAssetUrlService } from "../generation/signed-asset-url.service";

@Controller("orders")
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly timeline: OrderTimelineService,
    private readonly signedAssetUrl: SignedAssetUrlService
  ) {}

  @Post()
  create(@CurrentUser() user: { id: string }, @Body() dto: CreateOrderDto) {
    return this.orders.createFromQuote(user.id, dto.quoteId);
  }

  @Get(":id")
  async getById(@Param("id") id: string, @CurrentUser() user: { id: string }) {
    const order = await this.orders.findById(id, user.id);

    // SC-003/Princípio III — finalModelUrl é uma chave interna de
    // storage; nunca devolvida crua. Só vira URL assinada quando o
    // pagamento é revalidado agora mesmo (SignedAssetUrlService), nunca
    // só por o campo estar preenchido no banco.
    let finalModelSignedUrl: string | null = null;
    if (order.finalModelUrl) {
      try {
        finalModelSignedUrl = await this.signedAssetUrl.getFinalModelUrl(order.id, { userId: user.id });
      } catch {
        finalModelSignedUrl = null;
      }
    }
    const { finalModelUrl: _rawKey, ...safeOrder } = order;
    return { ...safeOrder, finalModelSignedUrl };
  }

  @Get(":id/timeline")
  getTimeline(@Param("id") id: string, @CurrentUser() user: { id: string }) {
    return this.timeline.getTimeline(id, user.id);
  }
}
