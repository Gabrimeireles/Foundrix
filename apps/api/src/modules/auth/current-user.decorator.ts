import { createParamDecorator, ExecutionContext } from "@nestjs/common";

export type CurrentUser = { id: string } | undefined;

/** Extrai req.user (setado pelo JwtAuthGuard/OptionalJwtAuthGuard). */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): CurrentUser => {
  const request = ctx.switchToHttp().getRequest();
  return request.user;
});
