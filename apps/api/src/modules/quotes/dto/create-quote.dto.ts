import { IsIn, IsString } from "class-validator";
import { QUOTE_COMPLEXITY_MULTIPLIER, QUOTE_MATERIAL_BASE_BRL, QUOTE_SIZE_MULTIPLIER } from "../quote-pricing";

export class CreateQuoteDto {
  @IsString()
  preview3dGenerationAttemptId!: string;

  @IsIn(Object.keys(QUOTE_SIZE_MULTIPLIER))
  size!: keyof typeof QUOTE_SIZE_MULTIPLIER;

  @IsIn(Object.keys(QUOTE_MATERIAL_BASE_BRL))
  material!: keyof typeof QUOTE_MATERIAL_BASE_BRL;

  @IsIn(Object.keys(QUOTE_COMPLEXITY_MULTIPLIER))
  complexity!: keyof typeof QUOTE_COMPLEXITY_MULTIPLIER;
}
