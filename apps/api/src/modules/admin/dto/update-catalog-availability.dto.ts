import { IsInt, IsOptional, IsString, Min } from "class-validator";

export class UpdateCatalogAvailabilityDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;

  @IsOptional()
  @IsString()
  marketplaceUrl?: string;
}
