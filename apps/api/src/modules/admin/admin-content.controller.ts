import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "./roles.guard";
import { Roles } from "./roles.decorator";
import { StoreProductsService } from "../store/store-products.service";
import { LibraryService } from "../store/library.service";
import { CreateStoreProductDto } from "./dto/create-store-product.dto";
import { CreatePrintLibraryItemDto } from "./dto/create-print-library-item.dto";

/** Modo "Conteúdo" do admin — publicar produtos no catálogo (Loja) e peças na biblioteca. */
@Controller("admin/content")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.OPERATOR, UserRole.ADMIN)
export class AdminContentController {
  constructor(
    private readonly storeProducts: StoreProductsService,
    private readonly library: LibraryService
  ) {}

  @Get("products")
  listProducts(@Query("page") page?: string) {
    return this.storeProducts.findAll(page ? Number(page) : 1);
  }

  @Post("products")
  createProduct(@Body() dto: CreateStoreProductDto) {
    return this.storeProducts.create(dto);
  }

  @Get("library")
  listLibrary(@Query("page") page?: string) {
    return this.library.findAll({}, page ? Number(page) : 1);
  }

  @Post("library")
  createLibraryItem(@Body() dto: CreatePrintLibraryItemDto) {
    return this.library.create(dto);
  }
}
