import { Controller, Get, HttpCode, Param, Post, Query, UseGuards } from "@nestjs/common";
import { OptionalJwtAuthGuard } from "../auth/optional-jwt-auth.guard";
import { OptionalActorGuard } from "../auth/optional-actor.guard";
import { CurrentActor } from "../auth/current-actor.decorator";
import { Actor } from "../../common/actor.type";
import { StoreProductsService } from "./store-products.service";
import { ProductClickService } from "./product-click.service";

@Controller("store/products")
export class StoreController {
  constructor(
    private readonly products: StoreProductsService,
    private readonly clicks: ProductClickService
  ) {}

  @Get()
  findAll(@Query("page") page?: string) {
    return this.products.findAll(page ? Number(page) : 1);
  }

  @Get(":id")
  findById(@Param("id") id: string) {
    return this.products.findById(id);
  }

  /**
   * FR-013 — melhor esforço, público (mesmo sem sessão nenhuma). O
   * frontend abre `marketplaceUrl` independentemente da resposta desta
   * chamada (ver contracts/catalog-library.md).
   */
  @Post(":id/click")
  @HttpCode(204)
  @UseGuards(OptionalJwtAuthGuard, OptionalActorGuard)
  recordClick(@Param("id") id: string, @CurrentActor() actor: Actor | undefined) {
    return this.clicks.recordClick(id, actor);
  }
}
