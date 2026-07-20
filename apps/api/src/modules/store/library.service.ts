import { Injectable, NotFoundException } from "@nestjs/common";
import { OrderStatus, PrintLibraryItem } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

const ADVANCED_STATUSES: OrderStatus[] = [OrderStatus.PRINTED, OrderStatus.SHIPPED_OR_READY, OrderStatus.DELIVERED];

export type LibraryFilters = { category?: string; material?: string; style?: string };

@Injectable()
export class LibraryService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * FR-011 — só peças de pedidos concluídos/produção avançada (nunca
   * expõe algo ainda em orçamento/fila). Itens sem `orderId` (curadoria
   * de demonstração, sem cliente por trás) sempre aparecem.
   */
  findAll(filters: LibraryFilters): Promise<PrintLibraryItem[]> {
    return this.prisma.printLibraryItem.findMany({
      where: {
        ...(filters.category ? { category: filters.category } : {}),
        ...(filters.material ? { material: filters.material } : {}),
        ...(filters.style ? { style: filters.style } : {}),
        OR: [{ orderId: null }, { order: { status: { in: ADVANCED_STATUSES } } }]
      },
      select: { id: true, title: true, category: true, material: true, style: true, imageUrl: true, orderId: true, createdAt: true },
      orderBy: { createdAt: "desc" }
    });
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
