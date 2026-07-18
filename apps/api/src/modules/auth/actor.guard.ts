import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { AnonymousSessionService } from "./anonymous-session.service";

/**
 * Resolve req.actor a partir de req.user (setado por OptionalJwtAuthGuard,
 * que deve rodar antes deste na cadeia de guards) ou do header
 * `x-session-key` (sessão anônima do Studio, FR-018). Rejeita a request
 * se nenhum dos dois estiver presente/válido.
 */
@Injectable()
export class ActorGuard implements CanActivate {
  constructor(private readonly anonymousSession: AnonymousSessionService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    if (request.user?.id) {
      request.actor = { userId: request.user.id };
      return true;
    }

    const sessionKey = request.headers["x-session-key"];
    if (typeof sessionKey === "string" && sessionKey.length > 0) {
      this.anonymousSession.verify(sessionKey); // lança UnauthorizedException se inválida/expirada
      request.actor = { sessionKey };
      return true;
    }

    throw new UnauthorizedException("Conta ou sessão anônima (header x-session-key) necessária");
  }
}
