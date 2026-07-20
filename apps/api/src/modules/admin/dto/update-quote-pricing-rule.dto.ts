import { IsNumber, Min } from "class-validator";

export class UpdateQuotePricingRuleDto {
  @IsNumber()
  @Min(0.01)
  value!: number;
}
