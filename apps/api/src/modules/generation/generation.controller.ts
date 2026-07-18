import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { OptionalJwtAuthGuard } from "../auth/optional-jwt-auth.guard";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { ActorGuard } from "../auth/actor.guard";
import { CurrentActor } from "../auth/current-actor.decorator";
import { CurrentUser } from "../auth/current-user.decorator";
import { Actor } from "../../common/actor.type";
import { GenerationService } from "./generation.service";
import { CartoonDto } from "./dto/cartoon.dto";
import { Preview3dDto } from "./dto/preview-3d.dto";
import { Final3dDto } from "./dto/final-3d.dto";
import { PrismaService } from "../../prisma/prisma.service";
import { SignedAssetUrlService } from "./signed-asset-url.service";

const MAX_PHOTO_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

@Controller("generation")
export class GenerationController {
  constructor(
    private readonly generation: GenerationService,
    private readonly prisma: PrismaService,
    private readonly signedAssetUrl: SignedAssetUrlService
  ) {}

  @Post("cartoon")
  @UseGuards(OptionalJwtAuthGuard, ActorGuard)
  @UseInterceptors(FileInterceptor("photo", { storage: memoryStorage(), limits: { fileSize: MAX_PHOTO_SIZE_BYTES } }))
  async cartoon(@CurrentActor() actor: Actor, @UploadedFile() photo: Express.Multer.File, @Body() dto: CartoonDto) {
    if (!photo) {
      throw new BadRequestException("Foto obrigatória");
    }
    const attempt = await this.generation.generateCartoon(actor, dto.style, photo.buffer);
    return { id: attempt.id, status: attempt.status };
  }

  // Exige conta (ao menos lead — e-mail capturado via POST /auth/capture-email).
  // Não é mais anônimo: FR-010/recall precisa de um e-mail pra quem abandona
  // logo depois desta etapa, que é justamente a mais cara (Meshy).
  @Post("preview-3d")
  @UseGuards(JwtAuthGuard)
  async preview3d(@CurrentUser() user: { id: string }, @Body() dto: Preview3dDto) {
    const attempt = await this.generation.generatePreview3d({ userId: user.id }, dto.cartoonGenerationAttemptId);
    return { id: attempt.id, status: attempt.status };
  }

  @Post("final-3d")
  @UseGuards(JwtAuthGuard)
  async final3d(@CurrentUser() user: { id: string }, @Body() dto: Final3dDto) {
    const attempt = await this.generation.generateFinal3d({ userId: user.id }, dto.orderId);
    return { id: attempt.id, status: attempt.status, flaggedProblematic: attempt.flaggedProblematic };
  }

  @Get(":id")
  @UseGuards(OptionalJwtAuthGuard, ActorGuard)
  async getById(@Param("id") id: string, @CurrentActor() actor: Actor) {
    const attempt = await this.prisma.generationAttempt.findUnique({ where: { id } });
    if (!attempt) throw new NotFoundException();
    const owns = (actor.userId && attempt.userId === actor.userId) || (actor.sessionKey && attempt.sessionKey === actor.sessionKey);
    if (!owns) throw new NotFoundException();

    // outputUrl é uma chave interna de storage — nunca devolvida crua ao
    // cliente; sempre por trás de uma URL assinada de curta duração.
    const outputSignedUrl = attempt.outputUrl ? await this.signedAssetUrl.getGenerationOutputUrl(attempt.id, actor) : null;
    const { outputUrl: _outputUrl, inputUrl: _inputUrl, ...safeAttempt } = attempt;
    return { ...safeAttempt, outputSignedUrl };
  }
}
