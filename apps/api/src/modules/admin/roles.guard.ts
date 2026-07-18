import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { UserRole } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { ROLES_KEY } from "./roles.decorator";

/**
 * Exige um papel específico (operador/admin). Deve ser usado depois de
 * JwtAuthGuard na cadeia de guards (`@UseGuards(JwtAuthGuard, RolesGuard)`)
 * — este guard só lê `request.user`, não autentica por conta própria.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException();
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!user || !requiredRoles.includes(user.role)) {
      throw new ForbiddenException("Acesso restrito a operador/administrador");
    }
    return true;
  }
}
