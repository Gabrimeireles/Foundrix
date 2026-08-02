import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as crypto from "crypto";

const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // FR-018 — 24h

export type AnonymousSession = { sessionKey: string; expiresAt: Date };

/**
 * Sessão anônima do Studio (cliente curioso, sem cadastro) — FR-018.
 * Não existe tabela dedicada: o sessionKey é um token auto-descritivo
 * (timestamp + nonce, assinado por HMAC) que qualquer instância da API
 * consegue validar sem consulta ao banco. O que precisa ser limpo depois
 * de 24h é a foto enviada (GenerationAttempt.inputUrl), não uma entidade
 * "Sessão" — ver AnonymousSessionCleanupProcessor.
 */
@Injectable()
export class AnonymousSessionService {
  constructor(private readonly config: ConfigService) {}

  create(): AnonymousSession {
    const issuedAtMs = Date.now();
    const nonce = crypto.randomBytes(16).toString("hex");
    const payload = `${issuedAtMs}.${nonce}`;
    const signature = this.sign(payload);
    return {
      sessionKey: `${payload}.${signature}`,
      expiresAt: new Date(issuedAtMs + SESSION_TTL_MS)
    };
  }

  /** Lança UnauthorizedException se a assinatura não bater ou o token tiver expirado. */
  verify(sessionKey: string): void {
    const parts = sessionKey.split(".");
    if (parts.length !== 3) {
      throw new UnauthorizedException("Sessão anônima inválida");
    }
    const [issuedAtRaw, nonce, signature] = parts;
    const payload = `${issuedAtRaw}.${nonce}`;
    const expectedSignature = this.sign(payload);
    const signatureBuf = Buffer.from(signature);
    const expectedBuf = Buffer.from(expectedSignature);
    if (signatureBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(signatureBuf, expectedBuf)) {
      throw new UnauthorizedException("Sessão anônima inválida");
    }
    const issuedAtMs = Number(issuedAtRaw);
    if (!Number.isFinite(issuedAtMs) || Date.now() - issuedAtMs > SESSION_TTL_MS) {
      throw new UnauthorizedException("Sessão anônima expirada");
    }
  }

  private sign(payload: string): string {
    const secret = this.config.get<string>("ANONYMOUS_SESSION_SECRET") ?? this.config.get<string>("JWT_ACCESS_SECRET")!;
    return crypto.createHmac("sha256", secret).update(payload).digest("hex");
  }
}
