import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

/**
 * Autentica via JWT quando presente, mas nunca bloqueia a request —
 * usado nas rotas do Studio que aceitam tanto conta quanto sessão
 * anônima (ex.: POST /generation/cartoon). Erros de token inválido são
 * engolidos aqui; req.user simplesmente fica undefined.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard("jwt") {
  handleRequest<TUser = { id: string } | undefined>(_err: unknown, user: unknown): TUser {
    return (user ?? undefined) as TUser;
  }
}
