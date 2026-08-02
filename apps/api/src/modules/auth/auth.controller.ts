import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from "@nestjs/common";
import type { Request, Response } from "express";
import { AuthService, TokenPair } from "./auth.service";
import { AnonymousSessionService } from "./anonymous-session.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { CaptureEmailDto } from "./dto/capture-email.dto";
import { CompleteRegistrationDto } from "./dto/complete-registration.dto";
import { REFRESH_COOKIE_NAME, refreshCookieOptions } from "./refresh-cookie.constants";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { OptionalJwtAuthGuard } from "./optional-jwt-auth.guard";
import { OptionalActorGuard } from "./optional-actor.guard";
import { CurrentUser } from "./current-user.decorator";
import { CurrentActor } from "./current-actor.decorator";
import { Actor } from "../../common/actor.type";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly anonymousSession: AnonymousSessionService
  ) {}

  @Post("register")
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response) {
    const tokens = await this.auth.register(dto);
    return this.respondWithTokens(res, tokens);
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const tokens = await this.auth.login(dto);
    return this.respondWithTokens(res, tokens);
  }

  /**
   * Feature 4 (recall) — captura só o e-mail, sem senha, antes do preview
   * 3D. Aceita conta ou sessão anônima (quem já gerou o cartoon).
   */
  @Post("capture-email")
  @UseGuards(OptionalJwtAuthGuard, OptionalActorGuard)
  async captureEmail(@Body() dto: CaptureEmailDto, @CurrentActor() actor: Actor | undefined, @Res({ passthrough: true }) res: Response) {
    const tokens = await this.auth.captureEmail(dto, actor);
    return this.respondWithTokens(res, tokens);
  }

  /** Checkout — completa a MESMA conta/lead já autenticada (não pede e-mail de novo). */
  @Post("complete-registration")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async completeRegistration(@CurrentUser() user: { id: string }, @Body() dto: CompleteRegistrationDto) {
    await this.auth.completeRegistration(user.id, dto);
    return { ok: true };
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookieValue = req.cookies?.[REFRESH_COOKIE_NAME];
    const tokens = await this.auth.refresh(cookieValue);
    return this.respondWithTokens(res, tokens);
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookieValue = req.cookies?.[REFRESH_COOKIE_NAME];
    await this.auth.logout(cookieValue);
    res.clearCookie(REFRESH_COOKIE_NAME, { path: "/auth" });
  }

  @Post("anonymous-session")
  @HttpCode(HttpStatus.CREATED)
  anonymousSessionCreate() {
    return this.anonymousSession.create();
  }

  private respondWithTokens(res: Response, tokens: TokenPair & { user?: { id: string; role: string; hasPassword: boolean } }) {
    res.cookie(REFRESH_COOKIE_NAME, tokens.refreshCookieValue, refreshCookieOptions(tokens.refreshExpiresAt));
    return { accessToken: tokens.accessToken, ...(tokens.user ? { user: tokens.user } : {}) };
  }
}
