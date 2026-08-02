import { Controller, Get } from "@nestjs/common";

/**
 * Liveness endpoint for the deploy platform's health checks (docs/deploy). Deliberately does
 * not touch Postgres/Redis/BullMQ — it only proves the HTTP server itself is up, matching what
 * `docker compose exec` + `wget` checks are meant to verify.
 */
@Controller("health")
export class HealthController {
  @Get()
  check() {
    return { status: "ok" };
  }
}
