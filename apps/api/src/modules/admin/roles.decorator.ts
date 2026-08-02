import { SetMetadata } from "@nestjs/common";
import { UserRole } from "@prisma/client";

export const ROLES_KEY = "roles";

/** Marca uma rota como exigindo um dos papéis informados (ex.: @Roles(UserRole.OPERATOR, UserRole.ADMIN)). */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
