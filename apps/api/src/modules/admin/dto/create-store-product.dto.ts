import { IsNumber, IsOptional, IsString, Min, MinLength } from "class-validator";

export class CreateStoreProductDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  @Min(0.01)
  priceBrl!: number;

  @IsString()
  @MinLength(1)
  marketplaceUrl!: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;
}
