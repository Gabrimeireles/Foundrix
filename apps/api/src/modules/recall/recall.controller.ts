import { Controller, Get, ConflictException, GoneException, NotFoundException, Param, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { QuoteStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { AuthService, TokenPair } from "../auth/auth.service";
import { REFRESH_COOKIE_NAME, refreshCookieOptions } from "../auth/refresh-cookie.constants";
import { RecallTokenService } from "./recall-token.service";

const QUOTE_VALIDITY_DAYS = 7; // FR-006 — mesmo prazo de QuotesService

@Controller("recall")
export class RecallController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: RecallTokenService,
    private readonly auth: AuthService
  ) {}

  /**
   * FR-006 — reabre um Quote expirado (ou só retoma um ainda válido) a
   * partir do link assinado do e-mail de recall. Autentica quem clica
   * como o dono do Quote — o link já prova a titularidade.
   */
  @Get(":quoteId/reopen")
  async reopen(@Param("quoteId") quoteId: string, @Query("token") token: string, @Res({ passthrough: true }) res: Response) {
    if (!token) throw new NotFoundException("Link de recall inválido");
    this.tokenService.verify(quoteId, token);

    const quote = await this.prisma.quote.findUnique({ where: { id: quoteId }, include: { order: true } });
    if (!quote) throw new NotFoundException("Orçamento não encontrado");

    if (quote.order) {
      throw new ConflictException("Este orçamento já virou pedido — nada a reabrir");
    }
    if (quote.status !== QuoteStatus.PENDING && quote.status !== QuoteStatus.EXPIRED) {
      throw new GoneException("Este orçamento não está mais disponível");
    }

    const now = new Date();
    if (quote.status === QuoteStatus.EXPIRED || quote.expiresAt < now) {
      await this.prisma.quote.update({
        where: { id: quoteId },
        data: { status: QuoteStatus.PENDING, expiresAt: new Date(now.getTime() + QUOTE_VALIDITY_DAYS * 24 * 60 * 60 * 1000) }
      });
    }

    // Sem pixel de tracking — clique no link é o sinal de "aberto" que temos.
    await this.prisma.recallEvent.updateMany({ where: { quoteId, openedAt: null }, data: { openedAt: now } });

    const tokens: TokenPair & { user: { id: string; role: string; hasPassword: boolean } } = await this.auth.issueSessionForUser(quote.userId);
    res.cookie(REFRESH_COOKIE_NAME, tokens.refreshCookieValue, refreshCookieOptions(tokens.refreshExpiresAt));

    return { accessToken: tokens.accessToken, user: tokens.user, quoteId };
  }
}
