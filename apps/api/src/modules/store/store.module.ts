import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { StoreController } from "./store.controller";
import { StoreProductsService } from "./store-products.service";
import { ProductClickService } from "./product-click.service";
import { LibraryController } from "./library.controller";
import { LibraryService } from "./library.service";

@Module({
  imports: [AuthModule],
  controllers: [StoreController, LibraryController],
  providers: [StoreProductsService, ProductClickService, LibraryService],
  exports: [StoreProductsService, LibraryService]
})
export class StoreModule {}
