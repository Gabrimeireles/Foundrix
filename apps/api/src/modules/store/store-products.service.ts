import { Injectable, NotFoundException } from "@nestjs/common";
import { StoreProduct } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class StoreProductsService {
  constructor(private readonly prisma: PrismaService) {}

  /** FR-012 — listagem pública, sem carrinho/checkout interno. */
  findAll(): Promise<StoreProduct[]> {
    return this.prisma.storeProduct.findMany({ orderBy: { createdAt: "desc" } });
  }

  async findById(id: string): Promise<StoreProduct> {
    const product = await this.prisma.storeProduct.findUnique({ where: { id } });
    if (!product) throw new NotFoundException("Produto não encontrado");
    return product;
  }

  /** User Story 5 — disponibilidade puramente informativa, sem reserva de estoque real. */
  async updateAvailability(id: string, data: { stock?: number; marketplaceUrl?: string }): Promise<StoreProduct> {
    await this.findById(id);
    return this.prisma.storeProduct.update({ where: { id }, data });
  }
}
