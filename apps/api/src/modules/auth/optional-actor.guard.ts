import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { AnonymousSessionService } from "./anonymous-session.service";

/**
 * Como ActorGuard, mas nunca bloqueia a request — usado em
 * `POST /auth/capture-email`, que precisa funcionar tanto pra quem já
 * tem sessionKey/JWT (migra o ledger anônimo) quanto pra um visitante
 * totalmente novo que pula direto pro preview 3D sem ter feito cartoon.
 * `x-session-key` inválido/expirado é ignorado silenciosamente aqui
 * (não é motivo pra bloquear a captura de e-mail em si).
 */
@Injectable()
export class OptionalActorGuard implements CanActivate {
  constructor(private readonly anonymousSession: AnonymousSessionService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    if (request.user?.id) {
      request.actor = { userId: request.user.id };
      return true;
    }

    const sessionKey = request.headers["x-session-key"];
    if (typeof sessionKey === "string" && sessionKey.length > 0) {
      try {
        this.anonymousSession.verify(sessionKey);
        request.actor = { sessionKey };
      } catch {
        request.actor = undefined;
      }
    }

    return true;
  }
}
