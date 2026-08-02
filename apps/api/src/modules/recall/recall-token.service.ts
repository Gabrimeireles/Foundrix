import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as crypto from "crypto";

/**
 * Token assinado (HMAC) do link de recall — FR-006/FR-010. Não carrega
 * prazo próprio: quem decide se ainda há algo a reabrir é o estado do
 * Quote em si (`order` existente → convertido; `expiresAt` no passado →
 * revive), não o token. Um cuid de Quote já é imprevisível o bastante
 * pra não precisar de nonce/expiração adicional aqui.
 */
@Injectable()
export class RecallTokenService {
  constructor(private readonly config: ConfigService) {}

  create(quoteId: string): string {
    return this.sign(quoteId);
  }

  verify(quoteId: string, token: string): void {
    const expected = this.sign(quoteId);
    const tokenBuf = Buffer.from(token);
    const expectedBuf = Buffer.from(expected);
    if (tokenBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(tokenBuf, expectedBuf)) {
      throw new UnauthorizedException("Link de recall inválido");
    }
  }

  private sign(quoteId: string): string {
    const secret = this.config.get<string>("ANONYMOUS_SESSION_SECRET") ?? this.config.get<string>("JWT_ACCESS_SECRET")!;
    return crypto.createHmac("sha256", secret).update(`recall.${quoteId}`).digest("hex");
  }
}
