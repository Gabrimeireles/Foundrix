import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./common/http-exception.filter";
import { LoggingInterceptor } from "./common/logging.interceptor";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.enableCors({ origin: resolveCorsOrigin(), credentials: true });
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();

/**
 * Em dev, o Vite troca de porta sozinho quando 5173 já está ocupada
 * (ex.: 5174, 5175...) — travar CORS num único WEB_URL quebrava isso.
 * Fora de produção, aceita qualquer origin localhost/127.0.0.1; em
 * produção continua estrito no WEB_URL configurado.
 */
function resolveCorsOrigin(): boolean | string | RegExp {
  if (process.env.NODE_ENV === "production") {
    return process.env.WEB_URL ?? false;
  }
  return /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/;
}
