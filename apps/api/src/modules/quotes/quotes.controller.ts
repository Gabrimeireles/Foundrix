import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { QuotesService } from "./quotes.service";
import { CreateQuoteDto } from "./dto/create-quote.dto";

@Controller("quotes")
@UseGuards(JwtAuthGuard)
export class QuotesController {
  constructor(private readonly quotes: QuotesService) {}

  @Post()
  async create(@CurrentUser() user: { id: string }, @Body() dto: CreateQuoteDto) {
    const quote = await this.quotes.createAutomatic(user.id, dto.preview3dGenerationAttemptId, dto.size, dto.material, dto.complexity);
    // Breakdown agregado (FR-024) — base + custo operacional, nunca
    // detalhado por tentativa de geração/IA individual.
    return {
      id: quote.id,
      basePriceBrl: quote.basePriceBrl,
      operationalCostBrl: quote.operationalCostBrl,
      priceBrl: quote.priceBrl,
      status: quote.status,
      expiresAt: quote.expiresAt
    };
  }

  @Get(":id")
  async getById(@Param("id") id: string, @CurrentUser() user: { id: string }) {
    return this.quotes.findById(id, user.id);
  }
}
