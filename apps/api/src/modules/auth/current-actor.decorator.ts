import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { Actor } from "../../common/actor.type";

/** Extrai req.actor (setado pelo ActorGuard). */
export const CurrentActor = createParamDecorator((_: unknown, ctx: ExecutionContext): Actor => {
  return ctx.switchToHttp().getRequest().actor;
});
