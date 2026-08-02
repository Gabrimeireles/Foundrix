import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, StoreProduct } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

const PAGE_SIZE = 20;

export type CreateStoreProductInput = {
  name: string;
  description?: string;
  priceBrl: Prisma.Decimal | number;
  marketplaceUrl: string;
  imageUrl?: string;
};

@Injectable()
export class StoreProductsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * FR-012 — listagem pública, sem carrinho/checkout interno. Paginado
   * (20/página) — sem isso a lista cresce sem limite e quebra a página em
   * qualquer catálogo com volume real (mesma classe de bug já corrigida
   * na fila de produção do admin).
   */
  async findAll(page = 1) {
    const skip = (Math.max(1, page) - 1) * PAGE_SIZE;
    const [products, total] = await Promise.all([
      this.prisma.storeProduct.findMany({ orderBy: { createdAt: "desc" }, skip, take: PAGE_SIZE }),
      this.prisma.storeProduct.count()
    ]);
    return { products, total, page, pageSize: PAGE_SIZE };
  }

  create(data: CreateStoreProductInput): Promise<StoreProduct> {
    return this.prisma.storeProduct.create({ data });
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
