import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
import * as crypto from "crypto";
import { PrismaService } from "../../prisma/prisma.service";
import { Actor } from "../../common/actor.type";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { CaptureEmailDto } from "./dto/capture-email.dto";
import { CompleteRegistrationDto } from "./dto/complete-registration.dto";

const REFRESH_SECRET_BYTES = 32;
const BCRYPT_ROUNDS = 10;

export type TokenPair = {
  accessToken: string;
  refreshCookieValue: string;
  refreshExpiresAt: Date;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException("E-mail já cadastrado");
    }
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        name: dto.name,
        creditLedger: { create: {} }
      }
    });
    const tokens = await this.issueTokenPair(user.id, crypto.randomUUID());
    return { ...tokens, user: { id: user.id, role: user.role, hasPassword: !!user.passwordHash } };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || !user.passwordHash) {
      // Sem passwordHash = conta ainda é só lead (e-mail capturado no Studio,
      // nunca completou o cadastro) — não há senha nenhuma pra comparar.
      throw new UnauthorizedException("Credenciais inválidas");
    }
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException("Credenciais inválidas");
    }
    const tokens = await this.issueTokenPair(user.id, crypto.randomUUID());
    return { ...tokens, user: { id: user.id, role: user.role, hasPassword: !!user.passwordHash } };
  }

  /**
   * FR-010/Feature 4 (recall) — captura só o e-mail, sem senha, antes do
   * preview 3D (a etapa cara). Nunca autentica silenciosamente uma conta
   * que já tem senha definida — isso seria um jeito de sequestrar conta
   * alheia só sabendo o e-mail. Se o mesmo `sessionKey` anônimo já tinha
   * um CreditLedger/tentativas de geração (do cartoon), migra pra este
   * usuário em vez de deixar órfão ou conceder crédito grátis duplicado.
   */
  async captureEmail(dto: CaptureEmailDto, actor: Actor | undefined) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });

    if (existing && existing.passwordHash) {
      throw new ConflictException("Este e-mail já tem uma conta com senha — faça login em vez de continuar por aqui.");
    }

    const user =
      existing ??
      (await this.prisma.user.create({
        data: { email: dto.email }
      }));

    if (actor?.sessionKey) {
      await this.migrateAnonymousSessionToUser(actor.sessionKey, user.id);
    }

    const tokens = await this.issueTokenPair(user.id, crypto.randomUUID());
    return { ...tokens, user: { id: user.id, role: user.role, hasPassword: !!user.passwordHash } };
  }

  /**
   * Checkout: completa o cadastro do MESMO usuário/lead já autenticado
   * (JWT emitido em captureEmail) — nunca cria um segundo registro.
   */
  async completeRegistration(userId: string, dto: CompleteRegistrationDto): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    if (user.passwordHash) {
      throw new ConflictException("Esta conta já tem senha definida");
    }
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, name: dto.name ?? user.name }
    });
  }

  private async migrateAnonymousSessionToUser(sessionKey: string, userId: string): Promise<void> {
    const existingLedgerForUser = await this.prisma.creditLedger.findUnique({ where: { userId } });
    const anonymousLedger = await this.prisma.creditLedger.findUnique({ where: { sessionKey } });

    if (anonymousLedger && !existingLedgerForUser) {
      // Repassa o mesmo ledger (já reflete "cartoon usado?") em vez de
      // conceder duas gerações gratuitas pra mesma pessoa.
      await this.prisma.creditLedger.update({
        where: { id: anonymousLedger.id },
        data: { userId, sessionKey: null }
      });
    }
    // Se o usuário já tinha um ledger (lead recorrente), o ledger anônimo
    // desta visita fica órfão intencionalmente — não sobrescreve o
    // histórico de crédito já estabelecido da conta.

    await this.prisma.generationAttempt.updateMany({
      where: { sessionKey, userId: null },
      data: { userId }
    });
  }

  /**
   * Rotaciona o refresh token. Se o token apresentado já foi consumido
   * antes (revokedAt setado), trata como reuso e revoga toda a família.
   */
  async refresh(cookieValue: string | undefined): Promise<TokenPair & { user: { id: string; role: string; hasPassword: boolean } }> {
    const parsed = this.parseCookie(cookieValue);
    if (!parsed) {
      throw new UnauthorizedException("Refresh token ausente ou inválido");
    }
    const { sessionId, rawSecret } = parsed;

    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new UnauthorizedException("Sessão não encontrada");
    }

    if (session.revokedAt || session.expiresAt < new Date()) {
      // Token já usado/expirado sendo reapresentado — reuso: revoga a família inteira.
      await this.revokeFamily(session.familyId);
      throw new UnauthorizedException("Refresh token inválido — sessão revogada");
    }

    const valid = await bcrypt.compare(rawSecret, session.refreshTokenHash);
    if (!valid) {
      // Hash não bate mesmo com sessão "viva" — sinal de token forjado/adulterado.
      await this.revokeFamily(session.familyId);
      throw new UnauthorizedException("Refresh token inválido — sessão revogada");
    }

    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() }
    });

    const tokens = await this.issueTokenPair(session.userId, session.familyId);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: session.userId } });
    return { ...tokens, user: { id: user.id, role: user.role, hasPassword: !!user.passwordHash } };
  }

  async logout(cookieValue: string | undefined): Promise<void> {
    const parsed = this.parseCookie(cookieValue);
    if (!parsed) return;
    await this.prisma.session.updateMany({
      where: { id: parsed.sessionId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
  }

  /**
   * Autentica sem senha a partir só do userId — usado pelo link de
   * recall (User Story 4): quem clica já foi identificado como dono do
   * Quote pelo token assinado do próprio link, então não faz sentido
   * pedir login de novo.
   */
  async issueSessionForUser(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const tokens = await this.issueTokenPair(user.id, crypto.randomUUID());
    return { ...tokens, user: { id: user.id, role: user.role, hasPassword: !!user.passwordHash } };
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
  }

  private async issueTokenPair(userId: string, familyId: string): Promise<TokenPair> {
    const rawSecret = crypto.randomBytes(REFRESH_SECRET_BYTES).toString("hex");
    const refreshTokenHash = await bcrypt.hash(rawSecret, BCRYPT_ROUNDS);
    const refreshExpiresIn = this.config.get<string>("JWT_REFRESH_EXPIRES", "30d");
    const refreshExpiresAt = new Date(Date.now() + parseDurationMs(refreshExpiresIn));

    const session = await this.prisma.session.create({
      data: {
        userId,
        familyId,
        refreshTokenHash,
        expiresAt: refreshExpiresAt
      }
    });

    const accessToken = await this.jwt.signAsync(
      { sub: userId },
      {
        secret: this.config.get<string>("JWT_ACCESS_SECRET"),
        expiresIn: this.config.get<string>("JWT_ACCESS_EXPIRES", "15m")
      }
    );

    return {
      accessToken,
      refreshCookieValue: `${session.id}.${rawSecret}`,
      refreshExpiresAt
    };
  }

  private parseCookie(cookieValue: string | undefined): { sessionId: string; rawSecret: string } | null {
    if (!cookieValue) return null;
    const [sessionId, rawSecret] = cookieValue.split(".");
    if (!sessionId || !rawSecret) return null;
    return { sessionId, rawSecret };
  }
}

/** Converte strings tipo "15m"/"30d" em milissegundos. */
function parseDurationMs(duration: string): number {
  const match = /^(\d+)([smhd])$/.exec(duration.trim());
  if (!match) return 30 * 24 * 60 * 60 * 1000; // fallback: 30 dias
  const value = Number(match[1]);
  const unitMs: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000
  };
  return value * unitMs[match[2]];
}
