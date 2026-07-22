import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { OrderStatus, UserRole } from "@prisma/client";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { RolesGuard } from "./roles.guard";
import { Roles } from "./roles.decorator";
import { ProductionQueueService } from "./production-queue.service";
import { StoreProductsService } from "../store/store-products.service";
import { UpdateCatalogAvailabilityDto } from "./dto/update-catalog-availability.dto";

@Controller("admin/operations")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.OPERATOR, UserRole.ADMIN)
export class AdminOperationsController {
  constructor(
    private readonly productionQueue: ProductionQueueService,
    private readonly storeProducts: StoreProductsService
  ) {}

  @Get("production-queue")
  getProductionQueue(@Query("status") status?: OrderStatus, @Query("page") page?: string) {
    return this.productionQueue.getQueue(status, page ? Number(page) : 1);
  }

  @Post("generation/:id/approve")
  @HttpCode(204)
  approve(@Param("id") id: string, @CurrentUser() user: { id: string }) {
    return this.productionQueue.approve(id, user.id);
  }

  @Post("generation/:id/reject")
  @HttpCode(204)
  reject(@Param("id") id: string, @CurrentUser() user: { id: string }) {
    return this.productionQueue.reject(id, user.id);
  }

  @Get("catalog")
  getCatalog(@Query("page") page?: string) {
    return this.storeProducts.findAll(page ? Number(page) : 1);
  }

  @Patch("catalog/:id")
  updateCatalog(@Param("id") id: string, @Body() dto: UpdateCatalogAvailabilityDto) {
    return this.storeProducts.updateAvailability(id, dto);
  }
}
