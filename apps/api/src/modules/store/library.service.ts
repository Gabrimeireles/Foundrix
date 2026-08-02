import { Injectable, NotFoundException } from "@nestjs/common";
import { OrderStatus, PrintLibraryItem } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

const ADVANCED_STATUSES: OrderStatus[] = [OrderStatus.PRINTED, OrderStatus.SHIPPED_OR_READY, OrderStatus.DELIVERED];
const PAGE_SIZE = 20;

export type LibraryFilters = { category?: string; material?: string; style?: string };
export type CreatePrintLibraryItemInput = { title: string; category?: string; material?: string; style?: string; imageUrl: string };

@Injectable()
export class LibraryService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * FR-011 — só peças de pedidos concluídos/produção avançada (nunca
   * expõe algo ainda em orçamento/fila). Itens sem `orderId` (curadoria
   * de demonstração, sem cliente por trás) sempre aparecem. Paginado
   * (20/página) — mesma razão da paginação em StoreProductsService.
   */
  async findAll(filters: LibraryFilters, page = 1) {
    const where = {
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.material ? { material: filters.material } : {}),
      ...(filters.style ? { style: filters.style } : {}),
      OR: [{ orderId: null }, { order: { status: { in: ADVANCED_STATUSES } } }]
    };
    const skip = (Math.max(1, page) - 1) * PAGE_SIZE;
    const [items, total] = await Promise.all([
      this.prisma.printLibraryItem.findMany({
        where,
        select: { id: true, title: true, category: true, material: true, style: true, imageUrl: true, orderId: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        skip,
        take: PAGE_SIZE
      }),
      this.prisma.printLibraryItem.count({ where })
    ]);
    return { items, total, page, pageSize: PAGE_SIZE };
  }

  create(data: CreatePrintLibraryItemInput): Promise<PrintLibraryItem> {
    return this.prisma.printLibraryItem.create({ data });
  }

  async findById(id: string): Promise<PrintLibraryItem> {
    const item = await this.prisma.printLibraryItem.findFirst({
      where: { id, OR: [{ orderId: null }, { order: { status: { in: ADVANCED_STATUSES } } }] },
      select: { id: true, title: true, category: true, material: true, style: true, imageUrl: true, orderId: true, createdAt: true }
    });
    if (!item) throw new NotFoundException("Peça não encontrada");
    return item;
  }
}
